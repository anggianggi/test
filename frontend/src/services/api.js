/** Membuat fungsi API yang otomatis membawa token sesi administrator. */
export function createApiClient(token, onUnauthorized) {
  return async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    let body = null;
    try {
      body = await response.json();
    } catch {
      // Respons 204 memang tidak memiliki body JSON.
    }

    if (response.status === 401) {
      onUnauthorized?.();
      throw new Error(body?.error || 'Sesi berakhir, silakan login kembali.');
    }
    if (!response.ok) {
      throw new Error(body?.error || body?.message || 'Permintaan gagal.');
    }
    return body;
  };
}

/** Login publik; belum ada token sebelum pengguna berhasil masuk. */
export async function signIn(email, password) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Login gagal.');
  return result;
}
