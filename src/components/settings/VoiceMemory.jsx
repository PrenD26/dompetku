import { useState } from 'react'
import { forgetLesson, forgetLessons, readLessons } from '../../lib/chat/voiceLearn'
import { forgetWord, forgetWords, readWords } from '../../lib/chat/voiceWords'
import { forgetAlias, forgetAliases, readAliases } from '../../lib/chat/voiceAlias'
import { aliasRows, lessonRows, wordRows } from '../../lib/chat/voiceMemory'
import { forgetAllRapi, forgetRapi, readRapi } from '../../lib/chat/voiceRapi'
import { ask } from '../../lib/view/confirm'
import { pillBtn2 } from '../../lib/view/ui'
import { Section, Row } from '../ui/Controls'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import Collapse from '../ui/Collapse'

/* Halaman "Kebiasaan suara" (Pengaturan → Avara AI): isi memori Avara yang dulu hanya bisa
   dihapus semuanya. Tiga bagian, semuanya tersimpan di perangkat ini:
   - Kalimat yang diingat: ucapan yang pernah dipahami AI lalu kamu simpan; lain kali dipakai
     langsung tanpa AI.
   - Kata yang dikenali: kata → jenis (pengeluaran/pemasukan) dan kategori milikmu.
   - Koreksi nama: kata yang sering salah didengar → wallet/kategori yang kamu pilih.
   Tiap butir bisa dilupakan sendiri-sendiri. Barisnya dibentuk `lib/chat/voiceMemory.js`. */

const WORDS_SHOWN = 12

const dateLabel = (at) =>
  at ? new Date(at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''

function Forget({ label, onClick }) {
  return (
    <button type="button" aria-label={`Lupakan ${label}`} onClick={onClick}
            className="-mr-1.5 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-[var(--chip)] hover:text-neg">
      <Icon name="trash" size={18} />
    </button>
  )
}

export default function VoiceMemory({ user, accounts, categories, onChange, notify }) {
  const uid = user.id
  const [, setTick] = useState(0)
  const [allWords, setAllWords] = useState(false)
  const ctx = { accounts, categories }

  const lessons = readLessons(uid)
  const lRows = lessonRows(lessons, ctx)
  const wRows = wordRows(readWords(uid), ctx)
  const aRows = aliasRows(readAliases(uid), ctx)
  const rRows = readRapi(uid)

  const done = (msg) => { setTick((n) => n + 1); onChange?.(); if (msg) notify?.(msg) }
  const forgetAll = async () => {
    const ok = await ask('Hapus semua kebiasaan suara dari perangkat ini? Avara akan mulai belajar lagi dari awal.',
      { title: 'Lupakan semua?', confirm: 'Lupakan', danger: true })
    if (!ok) return
    forgetLessons(uid); forgetWords(uid); forgetAliases(uid); forgetAllRapi(uid)
    done('Semua kebiasaan suara dilupakan.')
  }

  const empty = !lRows.length && !wRows.length && !aRows.length && !rRows.length

  return (
    <>
      <div className="mt-2 rounded-card border border-line bg-white p-4">
        <div className="flex items-start gap-3">
          <IconTile icon="mic" tint="teal" size={38} />
          <p className="m-0 text-[12.5px] leading-relaxed text-muted">
            Avara belajar dari transaksi yang kamu simpan lewat ucapan. Yang dipelajari tersimpan di perangkat ini
            dan dipakai supaya ucapan serupa langsung dipahami tanpa AI. Hapus yang keliru kapan saja.
          </p>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[[lRows.length, 'Kalimat'], [wRows.length, 'Kata'], [lessons.hits, 'AI dihemat']].map(([n, l]) => (
            <div key={l} className="rounded-2xl bg-[var(--chip2)] px-1 py-2.5">
              <div className="text-[18px] font-extrabold tabular-nums leading-none">{Number(n).toLocaleString('id-ID')}</div>
              <div className="mt-1 text-[11.5px] text-muted">{l}</div>
            </div>
          ))}
        </div>
      </div>

      {empty && (
        <p className="mb-0 mt-5 px-2 text-center text-[13px] leading-relaxed text-muted">
          Belum ada yang diingat. Setelah Avara memahami ucapanmu dan kamu menyimpan transaksinya, hasilnya muncul di sini.
        </p>
      )}

      {lRows.length > 0 && (
        <Section label="Kalimat yang diingat">
          {lRows.map((r) => (
            <Row key={r.key} title={r.title}
                 desc={(
                   <>
                     <span className="block">{r.meta}</span>
                     <span className="block">
                       {r.stale ? 'Tidak berlaku lagi · ' : ''}Kata kunci: {r.words} · {r.n}×{r.at ? ` · ${dateLabel(r.at)}` : ''}
                     </span>
                   </>
                 )}
                 trailing={<Forget label={r.title} onClick={() => { forgetLesson(uid, r.key); done('Dilupakan.') }} />} />
          ))}
        </Section>
      )}

      {rRows.length > 0 && (
        <Section label="Kalimat yang dirapikan">
          {rRows.map((r) => (
            <Row key={`${r.k}|${r.ctx}`} title={`“${r.k}”`}
                 desc={`Dibaca: ${r.out}${r.ctx ? ` · setelah “${r.ctx}”` : ''}`}
                 trailing={<Forget label={r.k} onClick={() => { forgetRapi(uid, r.k, r.ctx); done('Dilupakan.') }} />} />
          ))}
        </Section>
      )}

      {wRows.length > 0 && (
        <Section label="Kata yang dikenali">
          {wRows.slice(0, WORDS_SHOWN).map((r) => (
            <Row key={r.word} title={r.word} desc={`${r.meta} · dilihat ${r.total}×`}
                 trailing={<Forget label={r.word} onClick={() => { forgetWord(uid, r.word); done('Dilupakan.') }} />} />
          ))}
          <Collapse open={allWords}>
            {wRows.slice(WORDS_SHOWN).map((r) => (
              <Row key={r.word} title={r.word} desc={`${r.meta} · dilihat ${r.total}×`}
                   trailing={<Forget label={r.word} onClick={() => { forgetWord(uid, r.word); done('Dilupakan.') }} />} />
            ))}
          </Collapse>
          {wRows.length > WORDS_SHOWN && (
            <div className="border-t border-line p-3">
              <button type="button" className={pillBtn2 + ' w-full'} aria-expanded={allWords} onClick={() => setAllWords((v) => !v)}>
                {allWords ? 'Sembunyikan' : `Tampilkan semua (${wRows.length})`}
                <Icon name={allWords ? 'chevron-up' : 'chevron-down'} size={18} />
              </button>
            </div>
          )}
        </Section>
      )}

      {aRows.length > 0 && (
        <Section label="Koreksi nama">
          {aRows.map((r) => (
            <Row key={r.heard} title={`“${r.heard}”`}
                 desc={r.stale ? `${r.type} sudah dihapus` : `Dibaca sebagai ${r.type.toLowerCase()} ${r.name}`}
                 trailing={<Forget label={r.heard} onClick={() => { forgetAlias(uid, r.heard); done('Dilupakan.') }} />} />
          ))}
        </Section>
      )}

      {!empty && (
        <Section>
          <Row center danger title="Lupakan semua" onClick={forgetAll} />
        </Section>
      )}
    </>
  )
}
