"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiRequestError, Player } from "@/lib/api";
import Avatar from "@/components/Avatar";

export default function PlayersPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");

  async function refresh() {
    try {
      setPlayers(await api.listPlayers());
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to load players");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createPlayer({ name, email: email || undefined });
      setName("");
      setEmail("");
      await refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to create player");
    }
  }

  function startEdit(p: Player) {
    setEditingId(p._id);
    setEditName(p.name);
    setEditEmail(p.email || "");
  }

  async function handleUpdate(id: string) {
    setError(null);
    try {
      await api.updatePlayer(id, { name: editName, email: editEmail || undefined });
      setEditingId(null);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to update player");
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      await api.deletePlayer(id);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to delete player");
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
        <span>🃏</span> Memory Duel
      </Link>
      <div className="fade-in-up">
        <p className="text-sm font-medium uppercase tracking-widest text-violet-400">Roster</p>
        <h1 className="font-display text-4xl font-semibold text-white">Players</h1>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      <form onSubmit={handleCreate} className="glass fade-in-up flex flex-wrap items-end gap-4 p-6">
        <label className="flex flex-col text-sm text-slate-300">
          Name
          <input
            required
            className="input-game mt-1.5"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Priya"
          />
        </label>
        <label className="flex flex-col text-sm text-slate-300">
          Email (optional)
          <input
            type="email"
            className="input-game mt-1.5"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="priya@example.com"
          />
        </label>
        <button type="submit" className="btn-primary">
          + Add player
        </button>
      </form>

      {players.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-500">
          No players yet — add the first one above.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((p) => (
            <div key={p._id} className="glass glass-hover fade-in-up p-5">
              {editingId === p._id ? (
                <div className="space-y-3">
                  <input
                    className="input-game w-full"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                  <input
                    className="input-game w-full"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="email (optional)"
                  />
                  <div className="flex gap-2 text-sm">
                    <button onClick={() => handleUpdate(p._id)} className="btn-primary py-1.5 text-sm">
                      Save
                    </button>
                    <button onClick={() => setEditingId(null)} className="btn-ghost py-1.5 text-sm">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <Avatar id={p._id} name={p.name} size={44} />
                    <div className="min-w-0">
                      <div className="truncate font-display font-semibold text-white">{p.name}</div>
                      <div className="truncate text-xs text-slate-400">{p.email || "no email"}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>Joined {new Date(p.createdAt).toLocaleDateString()}</span>
                    <div className="flex gap-3">
                      <button onClick={() => startEdit(p)} className="text-cyan-400 hover:text-cyan-300">
                        Edit
                      </button>
                      <button onClick={() => handleDelete(p._id)} className="text-rose-400 hover:text-rose-300">
                        Delete
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
