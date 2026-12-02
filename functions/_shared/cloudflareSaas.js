const cloudflareApiBase = 'https://api.cloudflare.com/client/v4'

export function hasSaasConfig(env) {
  return Boolean(
    typeof env?.CLOUDFLARE_ZONE_ID === 'string' && env.CLOUDFLARE_ZONE_ID.trim()
    && typeof env?.CLOUDFLARE_API_TOKEN === 'string' && env.CLOUDFLARE_API_TOKEN.trim(),
  )
}

function authHeaders(env) {
  return {
    Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN.trim()}`,
    'Content-Type': 'application/json',
  }
}

function mapCloudflareStatus(result) {
  const hostStatus = result?.status
  const sslStatus = result?.ssl?.status
  const errors = [
    ...(Array.isArray(result?.verification_errors) ? result.verification_errors : []),
    ...(Array.isArray(result?.ssl?.validation_errors) ? result.ssl.validation_errors.map((e) => e?.message).filter(Boolean) : []),
  ]

  if (hostStatus === 'active' && sslStatus === 'active') {
    return { status: 'active', error: '' }
  }
  if (hostStatus === 'blocked' || hostStatus === 'deleted') {
    return { status: 'error', error: errors[0] || 'Domínio bloqueado ou removido na Cloudflare.' }
  }
  if (hostStatus === 'active' || sslStatus === 'pending_validation' || sslStatus === 'pending_issuance' || sslStatus === 'pending_deployment') {
    return { status: 'pending_ssl', error: errors[0] || '' }
  }
  return { status: 'pending_dns', error: errors[0] || '' }
}

function formatVerificationRecords(result) {
  const records = []
  if (result?.ownership_verification?.name && result?.ownership_verification?.value) {
    records.push({
      type: result.ownership_verification.type?.toUpperCase() || 'TXT',
      name: result.ownership_verification.name,
      value: result.ownership_verification.value,
    })
  }
  if (Array.isArray(result?.ssl?.validation_records)) {
    for (const record of result.ssl.validation_records) {
      if (record?.txt_name && record?.txt_value) {
        records.push({ type: 'TXT', name: record.txt_name, value: record.txt_value })
      }
    }
  }
  return records
}

async function callCloudflareApi(env, path, options = {}) {
  const zoneId = env.CLOUDFLARE_ZONE_ID.trim()
  const response = await fetch(`${cloudflareApiBase}/zones/${encodeURIComponent(zoneId)}${path}`, {
    ...options,
    headers: {
      ...authHeaders(env),
      ...(options.headers || {}),
    },
  })
  const payload = await response.json().catch(() => null)
  return { ok: response.ok && Boolean(payload?.success), status: response.status, payload }
}

export async function findCustomHostnameByName(env, hostname) {
  if (!hasSaasConfig(env)) return null
  const { ok, payload } = await callCloudflareApi(
    env,
    `/custom_hostnames?hostname=${encodeURIComponent(hostname)}`,
    { method: 'GET' },
  )
  if (!ok || !Array.isArray(payload?.result)) return null
  return payload.result.find((item) => item?.hostname?.toLowerCase() === hostname.toLowerCase()) ?? null
}

export async function registerCustomHostname(env, hostname) {
  if (!hasSaasConfig(env)) {
    return {
      hostnameId: null,
      status: 'pending_dns',
      error: '',
      verificationRecords: [],
    }
  }

  const existing = await findCustomHostnameByName(env, hostname)
  if (existing) {
    const mapped = mapCloudflareStatus(existing)
    return {
      hostnameId: existing.id,
      status: mapped.status,
      error: mapped.error,
      verificationRecords: formatVerificationRecords(existing),
    }
  }

  const { ok, payload } = await callCloudflareApi(env, '/custom_hostnames', {
    method: 'POST',
    body: JSON.stringify({
      hostname,
      ssl: {
        method: 'http',
        type: 'dv',
        settings: { min_tls_version: '1.2' },
      },
    }),
  })

  if (!ok || !payload?.result) {
    const message = payload?.errors?.[0]?.message || 'Não foi possível registrar o domínio na Cloudflare.'
    return {
      hostnameId: null,
      status: 'error',
      error: message,
      verificationRecords: [],
    }
  }

  const mapped = mapCloudflareStatus(payload.result)
  return {
    hostnameId: payload.result.id,
    status: mapped.status,
    error: mapped.error,
    verificationRecords: formatVerificationRecords(payload.result),
  }
}

export async function checkCustomHostname(env, hostnameId, hostname) {
  if (!hasSaasConfig(env)) {
    return {
      hostnameId: hostnameId || null,
      status: 'pending_dns',
      error: '',
      verificationRecords: [],
      checkedWithCloudflare: false,
    }
  }

  let result = null
  if (hostnameId) {
    const response = await callCloudflareApi(env, `/custom_hostnames/${encodeURIComponent(hostnameId)}`, {
      method: 'GET',
    })
    if (response.ok && response.payload?.result) result = response.payload.result
  }

  if (!result && hostname) {
    result = await findCustomHostnameByName(env, hostname)
  }

  if (!result) {
    return await registerCustomHostname(env, hostname)
  }

  const mapped = mapCloudflareStatus(result)
  return {
    hostnameId: result.id,
    status: mapped.status,
    error: mapped.error,
    verificationRecords: formatVerificationRecords(result),
    checkedWithCloudflare: true,
  }
}

export async function removeCustomHostname(env, hostnameId) {
  if (!hasSaasConfig(env) || !hostnameId) return
  try {
    await callCloudflareApi(env, `/custom_hostnames/${encodeURIComponent(hostnameId)}`, {
      method: 'DELETE',
    })
  } catch {
    // Cleanup is best-effort when switching back to platform domain.
  }
}
