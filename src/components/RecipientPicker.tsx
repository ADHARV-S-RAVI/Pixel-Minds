import { useState } from 'react';
import type { User } from '../types';

type Recipient = Pick<User, 'id' | 'displayName' | 'email'>;

export function RecipientPicker({ users, value, onChange }: {
  users: Recipient[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const selected = users.find(user => user.id === value);
  const query = search.trim().toLowerCase();
  const matches = query ? users.filter(user =>
    [user.displayName, user.email].some(field => field?.toLowerCase().includes(query))
  ) : users;

  function identity(user: Recipient) {
    return <span className="min-w-0 break-words">
      <strong className="block">{user.displayName || 'User'}</strong>
      <span className="text-slate-600">{user.email || user.id}</span>
    </span>;
  }

  return (
    <fieldset className="min-w-0 space-y-2 text-xs text-slate-900">
      <legend className="font-semibold mb-1">Select Registered Recipient</legend>
      {selected ? (
        <div className="flex items-center justify-between gap-3 bg-blue-50 rounded-xl px-3 py-2">
          {identity(selected)}
          <button type="button" className="min-h-11 font-bold text-blue-700 cursor-pointer"
            onClick={() => onChange('')}>Change</button>
        </div>
      ) : (
        <>
          <input type="search" value={search} aria-label="Search recipients by name or email"
            placeholder="Search by name or email" autoComplete="off"
            className="w-full rounded-xl border border-black/10 bg-white p-3 focus:border-blue-500"
            onChange={event => setSearch(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
          <p role="status" className="text-slate-600">
            {matches.length ? matches.length + (matches.length === 1 ? ' match' : ' matches') : 'No matching users found.'}
          </p>
          {matches.length > 0 && (
            <div key={query} className="max-h-48 overflow-y-auto rounded-xl bg-white divide-y divide-slate-100">
              {matches.map(user => (
                <button key={user.id} type="button" className="block w-full text-left p-3 hover:bg-blue-50 focus:bg-blue-50 cursor-pointer"
                  onClick={() => { setSearch(''); onChange(user.id); }}>
                  {identity(user)}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}
