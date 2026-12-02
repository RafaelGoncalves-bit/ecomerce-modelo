import { useState } from 'react'
import { validateCustomDomain } from '../../../shared/storeDomain.js'
import { requestAdmin } from '../../data/adminApi.js'

const fieldClass = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 py-2 text-base font-medium text-title-primary disabled:opacity-65'
const secondaryButtonClass = 'inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-paper px-4 py-2 text-center text-sm font-extrabold hover:border-primary hover:text-primary disabled:opacity-55'

const statusLabels = {
  unconfigured: { label: 'Não configurado', tone: 'bg-surface text-subtitle-primary' },
  pending_dns: { label: 'Aguardando DNS', tone: 'bg-surface text-title-primary' },
  pending_ssl: { label: 'Validando SSL', tone: 'bg-surface text-title-primary' },
  active: { label: 'Ativo com HTTPS', tone: 'bg-secondary text-on-secondary' },
  error: { label: 'Atenção necessária', tone: 'bg-primary/15 text-primary' },
}

function getDnsRecordHost(domain) {
  if (!domain) return 'www'
  const parts = domain.split('.')
  if (parts.length <= 2) return '@'
  if (parts.length === 3 && (parts[1] === 'com' || parts[1] === 'net' || parts[1] === 'org') && parts[2].length === 2) {
    return '@'
  }
  return parts.slice(0, -(parts.at(-1).length === 2 && parts.length >= 4 ? 3 : 2)).join('.') || 'www'
}

export default function StoreDomainManager({ activeStore, onStoreUpdated, onSessionExpired }) {
  const [domainMode, setDomainMode] = useState(activeStore.domainMode || 'platform')
  const [customDomain, setCustomDomain] = useState(activeStore.customDomain || '')
  const [verificationRecords, setVerificationRecords] = useState([])
  const [saving, setSaving] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const statusInfo = statusLabels[activeStore.customDomainStatus] ?? statusLabels.unconfigured
  const isApex = getDnsRecordHost(activeStore.customDomain || customDomain) === '@'
  const dnsHost = getDnsRecordHost(activeStore.customDomain || customDomain)
  const dnsTarget = activeStore.dnsTarget || 'destino-da-plataforma'
  const platformUrl = activeStore.urls?.platformSubdomainUrl || activeStore.urls?.platformPathUrl || `/loja/${activeStore.slug}`

  async function handleSave(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    if (domainMode === 'custom') {
      const check = validateCustomDomain(customDomain, activeStore.platformDomain || '')
      if (check.error) {
        setError(check.error)
        return
      }
    }

    setSaving(true)
    try {
      const result = await requestAdmin('/api/admin/store/domain', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domainMode,
          customDomain: domainMode === 'custom' ? customDomain : undefined,
        }),
      })
      onStoreUpdated(result.store)
      setCustomDomain(result.store.customDomain || '')
      setVerificationRecords(result.verificationRecords || [])
      setNotice(
        domainMode === 'platform'
          ? 'Loja configurada para usar o domínio da plataforma.'
          : 'Domínio próprio salvo. Confira as instruções de DNS abaixo.',
      )
    } catch (err) {
      if (err.status === 401) onSessionExpired?.()
      else setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleVerify() {
    if (!activeStore.customDomain || verifying) return
    setError('')
    setNotice('')
    setVerifying(true)
    try {
      const result = await requestAdmin('/api/admin/store/domain/verify', { method: 'POST' })
      onStoreUpdated(result.store)
      setVerificationRecords(result.verificationRecords || [])
      if (result.store.customDomainStatus === 'active') {
        setNotice('Domínio próprio verificado e ativo com HTTPS.')
      } else if (!result.checkedWithCloudflare) {
        setNotice('Domínio salvo. Configure CLOUDFLARE_ZONE_ID e CLOUDFLARE_API_TOKEN na Cloudflare para ativar SSL automático.')
      } else {
        setNotice('Verificação concluída. Confira o status e os registros DNS abaixo.')
      }
    } catch (err) {
      if (err.status === 401) onSessionExpired?.()
      else setError(err.message)
    } finally {
      setVerifying(false)
    }
  }

  return (
    <section aria-labelledby="store-domain-title" className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="store-domain-title" className="text-4xl font-extrabold tracking-tighter sm:text-5xl">Domínio</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-subtitle-primary sm:text-base">
            Escolha se a loja vai usar o endereço gratuito da plataforma ou um domínio próprio registrado por você.
          </p>
        </div>
      </header>

      <p role="status" className={notice ? 'rounded-xl border border-line bg-paper px-4 py-3 text-sm font-bold text-title-primary' : 'sr-only'}>
        {notice}
      </p>
      {error && (
        <p role="alert" className="rounded-xl border border-primary/20 bg-paper px-4 py-3 text-sm font-bold text-primary">
          {error}
        </p>
      )}

      <form onSubmit={handleSave} className="grid gap-5" aria-busy={saving}>
        <div className="grid gap-4 lg:grid-cols-2">
          <label className={`grid cursor-pointer gap-2 rounded-3xl border p-5 transition-colors ${domainMode === 'platform' ? 'border-secondary bg-paper shadow-xs' : 'border-line bg-paper/70 hover:border-secondary/50'}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5 text-base font-extrabold">
                <input
                  type="radio"
                  name="domainMode"
                  value="platform"
                  checked={domainMode === 'platform'}
                  onChange={() => setDomainMode('platform')}
                  className="size-4 accent-primary"
                />
                Domínio da plataforma
              </span>
              {activeStore.domainMode === 'platform' && (
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-extrabold text-on-secondary">Em uso</span>
              )}
            </div>
            <p className="text-sm leading-relaxed text-subtitle-primary">
              Funciona imediatamente com HTTPS, sem precisar configurar DNS.
            </p>
            <p className="rounded-xl bg-surface px-3 py-2 text-xs font-bold break-all text-title-primary">
              {platformUrl}
            </p>
            {activeStore.urls?.platformSubdomainUrl && (
              <p className="text-xs text-subtitle-primary">
                Acesso alternativo na plataforma: <span className="font-bold">{activeStore.urls.platformPathUrl}</span>
              </p>
            )}
          </label>

          <label className={`grid cursor-pointer gap-2 rounded-3xl border p-5 transition-colors ${domainMode === 'custom' ? 'border-secondary bg-paper shadow-xs' : 'border-line bg-paper/70 hover:border-secondary/50'}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5 text-base font-extrabold">
                <input
                  type="radio"
                  name="domainMode"
                  value="custom"
                  checked={domainMode === 'custom'}
                  onChange={() => setDomainMode('custom')}
                  className="size-4 accent-primary"
                />
                Domínio próprio
              </span>
              {activeStore.domainMode === 'custom' && (
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-extrabold text-on-secondary">Em uso</span>
              )}
            </div>
            <p className="text-sm leading-relaxed text-subtitle-primary">
              Conecte o seu próprio domínio (ex.: www.sualoja.com.br) apontando o DNS para a plataforma.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${statusInfo.tone}`}>
                {statusInfo.label}
              </span>
              {activeStore.customDomain && (
                <span className="text-xs font-bold break-all text-title-primary">{activeStore.customDomain}</span>
              )}
            </div>
          </label>
        </div>

        {domainMode === 'custom' && (
          <div className="grid gap-4 rounded-3xl border border-line bg-paper p-5 sm:p-6">
            <label className="grid gap-1.5 text-sm font-bold">
              <span>Seu domínio próprio</span>
              <input
                className={fieldClass}
                value={customDomain}
                onChange={(event) => setCustomDomain(event.target.value)}
                placeholder="www.sualoja.com.br"
                maxLength={253}
                disabled={saving}
                required
              />
              <span className="text-xs font-medium text-subtitle-primary">
                Informe apenas o domínio (sem https://). Recomendamos usar um subdomínio como www.sualoja.com.br ou loja.seusite.com.br.
              </span>
            </label>

            {activeStore.customDomainError && (
              <p role="alert" className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-semibold text-primary">
                {activeStore.customDomainError}
              </p>
            )}

            <div className="grid gap-3 rounded-2xl border border-line bg-surface/60 p-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-subtitle-primary">
                Configuração de DNS no seu provedor
              </h2>
              <div className="grid gap-2 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-xs font-bold text-subtitle-primary">Tipo</p>
                  <p className="mt-0.5 font-extrabold">CNAME</p>
                </div>
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-xs font-bold text-subtitle-primary">Nome / Entrada</p>
                  <p className="mt-0.5 font-extrabold break-all">{dnsHost}</p>
                </div>
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-xs font-bold text-subtitle-primary">Destino / Valor</p>
                  <p className="mt-0.5 font-extrabold break-all">{dnsTarget}</p>
                </div>
              </div>
              {isApex && (
                <p className="text-xs leading-relaxed text-subtitle-primary">
                  Atenção: domínios sem <strong>www</strong> (domínio raiz) exigem um provedor de DNS com CNAME flattening (como a Cloudflare) ou redirecionamento para <strong>www</strong>.
                </p>
              )}
              {!activeStore.saasIntegrationEnabled && (
                <p className="text-xs leading-relaxed text-subtitle-primary">
                  Integração automática de SSL (Cloudflare for SaaS): para emitir certificados automaticamente em produção, configure <code className="font-bold">CLOUDFLARE_ZONE_ID</code>, <code className="font-bold">CLOUDFLARE_API_TOKEN</code>, <code className="font-bold">PLATFORM_DOMAIN</code> e <code className="font-bold">PLATFORM_CNAME_TARGET</code> na Cloudflare.
                </p>
              )}
            </div>

            {verificationRecords.length > 0 && (
              <div className="grid gap-2 rounded-2xl border border-line bg-paper p-4">
                <h3 className="text-sm font-extrabold">Registros adicionais de validação</h3>
                <ul className="grid gap-2 text-xs">
                  {verificationRecords.map((record, index) => (
                    <li key={`${record.type}-${record.name}-${index}`} className="rounded-xl bg-surface p-3 break-all">
                      <strong>{record.type}</strong> · {record.name} → {record.value}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="button-primary disabled:opacity-60" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar configuração de domínio'}
          </button>
          {activeStore.customDomain && domainMode === 'custom' && (
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={handleVerify}
              disabled={verifying || saving}
            >
              {verifying ? 'Verificando…' : 'Verificar domínio'}
            </button>
          )}
        </div>
      </form>
    </section>
  )
}
