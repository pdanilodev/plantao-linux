import { describe, expect, test } from 'vitest'
import { LEIA_ME, MANIFESTOS, ShellCluster, lerYaml } from './cluster'

const novo = (familia: 'debian' | 'rocky' = 'debian') => new ShellCluster({
  host: 'acme-srv-01', familia, cpus: 4, memoria: { total: 7951, cache: 900, swapTotal: 2048, swapUsada: 0 },
  interfaces: [{ nome: 'enp1s0', ip: '192.168.0.50/24', mac: '52:54:00:3a:1c:50' }], gateway: '192.168.0.1',
  arquivos: { '/home/marina/loja/LEIA-ME.md': LEIA_ME, ...Object.fromEntries(Object.entries(MANIFESTOS).map(([k, v]) => [`/home/marina/loja/k8s/${k}`, v])) },
})
const fases = (s: ShellCluster, dono: string) => s.pods.filter((p) => p.dono === dono).map((p) => p.fase)

describe('yaml', () => {
  test('lê os manifestos da loja', () => {
    const docs = lerYaml(MANIFESTOS['web.yaml'])
    expect(docs.map((d) => d.kind)).toEqual(['Deployment', 'Service', 'Ingress'])
    expect(docs[2].spec.rules[0].http.paths[0].backend.service.port.number).toBe('80')
    expect(lerYaml(MANIFESTOS['banco.yaml'])[1].spec.template.spec.containers[0].env[2].valueFrom.secretKeyRef.name).toBe('loja-db')
  })
  test('aponta a linha de um erro de recuo', () => {
    expect(() => lerYaml('a: 1\n  b: 2\n')).toThrow(/line 2/)
  })
})

describe('a loja no ar', () => {
  for (const familia of ['debian', 'rocky'] as const) {
    test(`do zero até o site, no ${familia}`, () => {
      const s = novo(familia)
      expect(s.rodar('kubectl get nodes')).toMatch(/command not found/)
      s.rodar('curl -sfL https://get.k3s.io | sh -')
      expect(s.k3s).toBe(true)
      expect(s.rodar('kubectl get nodes')).toMatch(/permission denied/)
      s.rodar('mkdir -p ~/.kube && sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config && sudo chown $USER ~/.kube/config')
      expect(s.rodar('kubectl get nodes')).toMatch(/acme-srv-01\s+Ready/)
      expect(s.rodar('kubectl apply -f ~/loja/k8s/banco.yaml')).toMatch(/namespaces "loja" not found/)
      s.rodar('kubectl create namespace loja')
      s.rodar('kubectl apply -f ~/loja/k8s/banco.yaml')
      s.rodar('kubectl -n loja get pods')
      expect(fases(s, 'loja-db')).toEqual(['CreateContainerConfigError'])
      expect(s.rodar('kubectl -n loja describe pod deploy/loja-db')).toMatch(/secret "loja-db" not found/)
      s.rodar('kubectl -n loja create secret generic loja-db --from-literal=senha=Loja@2026')
      s.rodar('kubectl -n loja get pods')
      expect(fases(s, 'loja-db')).toEqual(['Running'])
      s.rodar('kubectl apply -f ~/loja/k8s/api.yaml')
      s.rodar('kubectl -n loja get pods')
      expect(fases(s, 'loja-api').every((f) => /Error|CrashLoopBackOff/.test(f))).toBe(true)
      expect(s.rodar('kubectl -n loja logs deploy/loja-api')).toMatch(/ENOTFOUND postgres/)
      expect(s.site('loja.local', '/').tipo).toBe('404')
      s.rodar("sed -i 's/value: postgres/value: loja-db/' ~/loja/k8s/api.yaml")
      s.rodar('kubectl apply -f ~/loja/k8s/api.yaml')
      s.rodar('kubectl -n loja get pods')
      s.rodar('kubectl apply -f ~/loja/k8s/web.yaml')
      s.rodar('kubectl -n loja get pods')
      const r = s.site('loja.local', '/')
      expect(r.tipo).toBe('loja')
      expect('produtos' in r && r.produtos?.length).toBe(6)
      expect(s.rodar("curl -H 'Host: loja.local' http://localhost/api/produtos")).toMatch(/Camiseta Tux/)
    })
  }

  test('o banco guarda os dados no volume, mesmo apagando o pod', () => {
    const s = novo()
    for (const c of ['curl -sfL https://get.k3s.io | sh -', 'sudo kubectl create namespace loja', 'sudo kubectl -n loja create secret generic loja-db --from-literal=senha=x', 'sudo kubectl apply -f /home/marina/loja/k8s/banco.yaml', 'true', 'true']) s.rodar(c)
    const db = s.pods.find((p) => p.dono === 'loja-db')!
    expect(s.rodar(`sudo kubectl -n loja exec ${db.nome} -- psql -U loja -d loja -c "insert into produtos (nome, preco, estoque) values ('Boné', 69.9, 3);"`)).toMatch(/INSERT 0 1/)
    s.rodar(`sudo kubectl -n loja delete pod ${db.nome}`)
    s.rodar('true'); s.rodar('true')
    const novoDb = s.pods.find((p) => p.dono === 'loja-db')!
    expect(novoDb.nome).not.toBe(db.nome)
    expect(s.rodar(`sudo kubectl -n loja exec ${novoDb.nome} -- psql -U loja -d loja -c "select count(*) from produtos;"`)).toMatch(/\b7\b/)
  })

  test('escalar além da máquina deixa pods em Pending', () => {
    const s = novo()
    for (const c of ['curl -sfL https://get.k3s.io | sh -', 'sudo kubectl create deployment carga --image=nginx:1.27', 'sudo kubectl scale deploy carga --replicas=3', 'true']) s.rodar(c)
    const d = s.obj('Deployment', 'carga', 'default')!
    d.doc.spec.template.spec.containers[0].resources = { requests: { memory: '3Gi', cpu: '100m' } }
    s.rodar('true'); s.rodar('true')
    expect(s.pods.filter((p) => p.dono === 'carga' && p.fase === 'Pending').length).toBeGreaterThan(0)
    expect(s.rodar('sudo kubectl get events')).toMatch(/Insufficient memory/)
  })
})
