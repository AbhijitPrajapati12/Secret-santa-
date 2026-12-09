export type Result = {
  name: string;
  giftee: string;
  /** Private key for this device (missing on results saved before wishlists existed) */
  token?: string;
  myWishlist?: string;
  gifteeWishlist?: string;
};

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

  reveal: (roomId: string, name: string, wishlist?: string) =>
    call<Result>(`/api/rooms/${roomId}/reveal`, {
      method: "POST",
      body: JSON.stringify({ name, wishlist }),
    }),

  me: (roomId: string, token: string) =>
    call<Omit<Result, "token">>(`/api/rooms/${roomId}/me`, { headers: { "x-participant-token": token } }),

  saveWishlist: (roomId: string, token: string, wishlist: string) =>
    call<{ myWishlist: string }>(`/api/rooms/${roomId}/wishlist`, {
      method: "PUT",
      headers: { "x-participant-token": token },
      body: JSON.stringify({ wishlist }),
    }),

  status: (roomId: string, hostToken: string) =>
    call<{ roomName: string; participants: { name: string; revealed: boolean; hasWishlist: boolean }[] }>(`/api/rooms/${roomId}/status`, {
      headers: { "x-host-token": hostToken },
    }),
};

/** Remember the result on this device so a refresh doesn't lose it */
export const store = {
  getResult: (roomId: string) => {
    try {
      const v = localStorage.getItem(`ss-result-${roomId}`);
      return v ? (JSON.parse(v) as Result) : null;
    } catch {
      return null;
    }
  },
  setResult: (roomId: string, r: Result) => {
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
