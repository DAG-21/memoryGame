"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError, Player } from "@/lib/api";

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
    <div className="space-y-8">
      <h1 className="text-xl font-semibold">Players</h1>
      {error && (
        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3 rounded border border-slate-200 bg-white p-4">
        <label className="flex flex-col text-sm">
          Name
          <input
            required
            className="mt-1 rounded border border-slate-300 px-2 py-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="flex flex-col text-sm">
          Email (optional)
          <input
            type="email"
            className="mt-1 rounded border border-slate-300 px-2 py-1"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button type="submit" className="rounded bg-slate-800 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-700">
          Add player
        </button>
      </form>

      <table className="w-full border-collapse overflow-hidden rounded border border-slate-200 bg-white text-sm">
        <thead className="bg-slate-100 text-left">
          <tr>
            <th className="px-3 py-2">Name</th>
            <th className="px-3 py-2">Email</th>
            <th className="px-3 py-2">Joined</th>
            <th className="px-3 py-2"></th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p._id} className="border-t border-slate-200">
              {editingId === p._id ? (
                <>
                  <td className="px-3 py-2">
                    <input
                      className="w-full rounded border border-slate-300 px-2 py-1"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      className="w-full rounded border border-slate-300 px-2 py-1"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                    />
                  </td>
                  <td className="px-3 py-2 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td className="space-x-2 px-3 py-2">
                    <button onClick={() => handleUpdate(p._id)} className="text-emerald-700 underline">
                      Save
                    </button>
                    <button onClick={() => setEditingId(null)} className="text-slate-500 underline">
                      Cancel
                    </button>
                  </td>
                </>
              ) : (
                <>
                  <td className="px-3 py-2">{p.name}</td>
                  <td className="px-3 py-2">{p.email || "—"}</td>
                  <td className="px-3 py-2 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td className="space-x-2 px-3 py-2">
                    <button onClick={() => startEdit(p)} className="text-blue-600 underline">
                      Edit
                    </button>
                    <button onClick={() => handleDelete(p._id)} className="text-red-600 underline">
                      Delete
                    </button>
                  </td>
                </>
              )}
            </tr>
          ))}
          {players.length === 0 && (
            <tr>
              <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                No players yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
