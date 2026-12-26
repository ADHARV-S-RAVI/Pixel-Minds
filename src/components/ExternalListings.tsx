import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink } from './Icons'
import { getCategoryMeta } from '../utils/meta'
import { type Listing } from '../data/externalListings'

export function useListingTime() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  return now
}

const deadline = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'
})
const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', dateStyle: 'medium' })

export function ExternalListings({items, preview = false}: {items: Listing[], preview?: boolean}) {
  const [expanded, setExpanded] = useState(false)
  if (!items.length) return null
  // Give every category a place before showing more from the same source.
  const groups = [...new Set(items.map(item => item.category))]
    .map(category => items.filter(item => item.category === category))
  const ordered = Array.from({length: Math.max(...groups.map(group => group.length))},
    (_, index) => groups.flatMap(group => group.slice(index, index + 1))).flat()
  const visible = preview ? ordered.slice(0, 3) : expanded ? ordered : ordered.slice(0, 6)
  return (
    <section id="external-listings" className="space-y-4 scroll-mt-28">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-black text-lg text-[#0e1b33] dark:text-white">External opportunities</h2>
        {preview && <Link className="text-blue-600 dark:text-sky-300 text-xs font-bold shrink-0" to="/opportunities#external-listings">Browse {items.length}</Link>}
      </div>
      {items.some(item => !item.selfPaced) && (
        <p className="text-xs text-slate-600 dark:text-slate-300">Registration is unconfirmed. Check availability and closing dates on the host site.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map(item => {
          const {Icon} = getCategoryMeta(item.category)
          return (
            <a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer"
              className="pm-glass-card flex flex-col min-w-0 rounded-2xl border border-white/90 p-5 hover:border-blue-400 focus-visible:outline-blue-600 [overflow-wrap:anywhere]">
              <span className="flex gap-2 items-center text-xs font-bold text-blue-600 dark:text-sky-300">
                <Icon size={16} />{item.category}<ExternalLink className="ml-auto" size={15} />
              </span>
              <h3 className="font-extrabold text-base mt-3 text-[#0e1b33] dark:text-white">{item.title}</h3>
              <p className="mt-1 mb-4 text-xs text-slate-600 dark:text-slate-300">{item.provider} · {item.location}</p>
              <div className="mt-auto space-y-2 text-xs">
                <p className="text-slate-700 dark:text-slate-200">
                  {item.deadline ? 'Reported deadline · ' + deadline.format(new Date(item.deadline)) + ' IST'
                    : item.start ? 'Starts ' + date.format(new Date(item.start))
                    : item.selfPaced ? 'Self-paced' : 'Deadline unconfirmed'}
                </p>
                <span className="block font-bold text-blue-600 dark:text-sky-300">View on {new URL(item.url).hostname.replace(/^www\./, '')}</span>
              </div>
            </a>
          )
        })}
      </div>
      {!preview && items.length > 6 && (
        <button type="button" aria-expanded={expanded} className="block mx-auto py-3 text-sm font-bold text-blue-600 dark:text-sky-300 cursor-pointer"
          onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : 'Show all ' + items.length + ' external listings'}</button>
      )}
    </section>
  )
}
