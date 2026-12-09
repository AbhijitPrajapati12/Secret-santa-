async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  return data as T;
}

export const api = {
  createRoom: (roomName: string, names: string[]) =>
    call<{ roomId: string; hostToken: string }>("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ roomName, names }),
    }),

  getRoom: (roomId: string) => call<{ roomName: string; participants: string[]; revealed: string[] }>(`/api/rooms/${roomId}`),

  reveal: (roomId: string, name: string) =>
    call<{ name: string; giftee: string }>(`/api/rooms/${roomId}/reveal`, {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  status: (roomId: string, hostToken: string) =>
    call<{ roomName: string; participants: { name: string; revealed: boolean }[] }>(`/api/rooms/${roomId}/status`, {
      headers: { "x-host-token": hostToken },
    }),
};

/** Remember the result on this device so a refresh doesn't lose it */
export const store = {
  getResult: (roomId: string) => {
    try {
      const v = localStorage.getItem(`ss-result-${roomId}`);
      return v ? (JSON.parse(v) as { name: string; giftee: string }) : null;
    } catch {
      return null;
    }
  },
  setResult: (roomId: string, r: { name: string; giftee: string }) => {
    try {
      localStorage.setItem(`ss-result-${roomId}`, JSON.stringify(r));
    } catch {}
  },
  getHostToken: (roomId: string) => {
    try {
      return localStorage.getItem(`ss-host-${roomId}`);
    } catch {
      return null;
    }
  },
  setHostToken: (roomId: string, token: string) => {
    try {
      localStorage.setItem(`ss-host-${roomId}`, token);
    } catch {}
  },
};
