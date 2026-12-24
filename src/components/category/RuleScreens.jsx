import { useMemo, useState } from 'react'
import { pillBtn, pillBtn2 } from '../../lib/view/ui'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'
import { hitungTerapan, kataCocok, rapikanKata, validasiAturan } from '../../lib/finance/kategoriAturan'
import { aturanError, deleteRule, insertRule, terapkanKategori, updateRule } from '../../lib/data/kategoriAturanDb'
import { useToastFrom } from '../../lib/view/toast'
import Icon from '../ui/Icon'
import SegTabs from '../ui/SegTabs'
import IconTile from '../ui/IconTile'
import KelolaHead, { KCARD, KLABEL } from '../layout/KelolaHead'
import { CatMark } from './CategoryList'

/* Layar kedua di tab Kategori: aturan "kalau catatan memuat kata X, sarankan kategori Y" buatan sendiri.
   Aturan ini hanya SARAN (form Catat, impor, suara, balasan notifikasi); tidak pernah menyimpan transaksi
   sendiri, dan selalu didahulukan dari aturan yang dipelajari Avara dari riwayat. */
const KINDS = [
  { key: 'pengeluaran', label: 'Pengeluaran' },
  { key: 'pemasukan', label: 'Pemasukan' },
]
const SEP_ALL = 'before:absolute before:left-4 before:right-4 before:top-0 before:h-px before:bg-line'

export function AturanKategori({ rules, categories, nDipelajari = 0, onBack, onAdd, onOpen, onOpenLearned }) {
  const byId = new Map(categories.map((c) => [c.id, c]))
  return (
    <div>
      <KelolaHead title="Aturan kategori" onBack={onBack} onAdd={() => onAdd()} addLabel="Tambah aturan" />
      <p className="mb-0 mt-2 px-2 text-[14px] leading-snug text-muted">
        Kalau catatan transaksi memuat kata tertentu, Avara menyarankan kategori yang kamu tentukan. Aturanmu
        selalu didahulukan dari yang dipelajari otomatis, dan kategori tetap kamu ketuk sendiri sebelum tersimpan.
      </p>

      {rules == null ? (
        <p className="mt-6 px-2 text-center text-[14px] text-muted">Memuat…</p>
      ) : rules.length === 0 ? (
        <div className="mt-6 px-2 text-center">
          <p className="m-0 text-[14px] leading-snug text-muted">Belum ada aturan. Contoh: catatan memuat “gojek” → Transportasi.</p>
          <button type="button" onClick={() => onAdd()} className={pillBtn + ' mt-4'}>Tambah aturan</button>
        </div>
      ) : (
        KINDS.map((k) => {
          const list = rules.filter((r) => r.kind === k.key)
          if (!list.length) return null
          return (
            <section key={k.key}>
              <h4 className={KLABEL + ' !mb-2'}>{k.label}</h4>
              <div className={KCARD}>
                {list.map((r) => {
                  const cat = byId.get(r.category_id)
                  const gone = !cat || cat.archived_at
                  return (
                    <button key={r.id} type="button" onClick={() => onOpen(r)} aria-label={`Ubah aturan ${r.keyword}`}
                            className={'relative flex min-h-[61px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left ' + SEP_ALL}>
                      <CatMark name={cat?.name ?? '?'} icon={cat?.icon} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[17px] font-bold leading-tight">“{r.keyword}”</span>
                        <span className="block truncate text-[13.5px] text-muted">
                          {gone ? (cat ? `${cat.name} (diarsipkan, aturan tidak dipakai)` : 'Kategori tidak ditemukan') : `→ ${cat.name}`}
                        </span>
                      </span>
                      <Icon name="chevron-right" size={14} className="shrink-0 text-muted opacity-70" />
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })
      )}

      {nDipelajari > 0 && onOpenLearned && (
        <button type="button" onClick={onOpenLearned}
                className={KCARD + ' mt-4 flex min-h-[64px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-left'}>
          <IconTile icon="av-lightbulb" tint="slate" size={44} />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold leading-tight">Dipelajari otomatis</span>
            <span className="block text-[13.5px] text-muted">{nDipelajari} kata dari riwayatmu</span>
          </span>
          <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
        </button>
      )}
    </div>
  )
}

/* Layar ketiga: aturan yang dipelajari Avara dari riwayat (dasar saran di form Catat). Bisa dilihat, dijadikan
   aturan tetap, atau dikoreksi dengan memilih kategori lain; semuanya lewat form aturan yang sama. */
export function AturanDipelajari({ learned, categories, onBack, onOpen }) {
  const byId = new Map(categories.map((c) => [c.id, c]))
  return (
    <div>
      <KelolaHead title="Dipelajari otomatis" onBack={onBack} />
      <p className="mb-0 mt-2 px-2 text-[14px] leading-snug text-muted">
        Kata yang sudah sering kamu catat ke kategori yang sama. Ketuk untuk menjadikannya aturan tetap, atau pilih
        kategori lain kalau Avara salah belajar. Aturan yang kamu simpan selalu didahulukan.
      </p>
      {learned.length === 0 ? (
        <p className="mt-6 px-2 text-center text-[14px] text-muted">Belum ada yang dipelajari. Muncul setelah kata yang sama dicatat minimal 2 kali ke kategori yang sama.</p>
      ) : (
        KINDS.map((k) => {
          const list = learned.filter((r) => r.kind === k.key)
          if (!list.length) return null
          return (
            <section key={k.key}>
              <h4 className={KLABEL + ' !mb-2'}>{k.label}</h4>
              <div className={KCARD}>
                {list.map((r) => {
                  const cat = byId.get(r.categoryId)
                  return (
                    <button key={r.kind + r.key} type="button" onClick={() => onOpen(r)} aria-label={`Jadikan aturan ${r.key}`}
                            className={'relative flex min-h-[61px] w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left ' + SEP_ALL}>
                      <CatMark name={cat?.name ?? '?'} icon={cat?.icon} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[17px] font-bold leading-tight">“{r.key}”</span>
                        <span className="block truncate text-[13.5px] text-muted">→ {cat?.name} · {r.count}× dicatat</span>
                      </span>
                      <Icon name="chevron-right" size={14} className="shrink-0 text-muted opacity-70" />
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })
      )}
    </div>
  )
}

/* Isi lembar tambah/ubah aturan. `rule` kosong = aturan baru. Jenis aturan tidak bisa diubah setelah dibuat. */
export function RuleForm({ rule = null, initial = null, defaultKind = 'pengeluaran', rules, categories, txs = [], onSaved }) {
  const edit = Boolean(rule)
  const [kind, setKind] = useState(rule?.kind ?? initial?.kind ?? defaultKind)
  const [keyword, setKeyword] = useState(rule?.keyword ?? initial?.keyword ?? '')
  const [categoryId, setCategoryId] = useState(rule?.category_id ?? initial?.categoryId ?? '')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)

  const options = kategoriPilihan(categories, kind).slice().sort((a, b) => a.name.localeCompare(b.name, 'id'))
  const sel = options.some((c) => c.id === categoryId) ? categoryId : ''
  const dicari = kataCocok(keyword)
  /* Transaksi lama yang cocok dengan kata dan kategori yang sedang diisi (dihitung langsung, belum disimpan). */
  const [termasukLain, setTermasukLain] = useState(false)
  const lama = useMemo(
    () => (sel !== '' && dicari.length ? hitungTerapan({ kind, keyword, categoryId: sel }, txs, categories) : null),
    [kind, keyword, sel, txs, categories, dicari.length],
  )
  const nKosong = lama?.kosong.length ?? 0
  const nLain = lama?.lain.length ?? 0
  const nTerapkan = nKosong + (termasukLain ? nLain : 0)

  const submit = async (e, terapkan = false) => {
    e?.preventDefault?.()
    if (busy) return
    const err = validasiAturan({ kind, keyword, categoryId: sel }, rules, categories, { ignoreId: rule?.id ?? null })
    if (err) return setError(err)
    if (terapkan && !navigator.onLine) return setError('Mengubah transaksi butuh internet.')
    setBusy(true)
    const kata = rapikanKata(keyword)
    const { error: dbErr } = edit
      ? await updateRule(rule.id, { keyword: kata, categoryId: sel })
      : await insertRule({ kind, keyword: kata, categoryId: sel })
    if (dbErr) { setBusy(false); return setError(aturanError(dbErr)) }
    let info
    if (terapkan && nTerapkan > 0) {
      const rows = [...lama.kosong, ...(termasukLain ? lama.lain : [])]
      const res = await terapkanKategori(rows, sel)
      info = res.error ? { gagal: res.error.message } : { count: res.count, undo: res.undo }
    }
    setBusy(false)
    onSaved(info ?? { pesan: edit ? 'Aturan diperbarui' : 'Aturan ditambahkan' })
  }

  const remove = async () => {
    if (!sure) return setSure(true)
    setBusy(true)
    const { error: dbErr } = await deleteRule(rule.id)
    setBusy(false)
    if (dbErr) return setError(aturanError(dbErr))
    onSaved({ pesan: 'Aturan dihapus' })
  }

  return (
    <form onSubmit={submit}>
      <h3 className="m-0 text-[22px] font-extrabold tracking-tight">{edit ? 'Ubah aturan' : initial ? 'Jadikan aturan' : 'Tambah aturan'}</h3>

      {edit ? (
        <p className="mb-0 mt-2 text-[14px] text-muted">Aturan {KINDS.find((k) => k.key === kind)?.label.toLowerCase()}.</p>
      ) : (
        <SegTabs className="mt-4" items={KINDS} value={kind}
                 onChange={(k) => { setKind(k); setError('') }}
                 label="Jenis aturan" itemClass="min-h-10 text-[16px]" />
      )}

      <label className="mt-4 flex min-h-[60px] flex-col justify-center rounded-2xl border-2 border-brand-500 bg-[var(--inset)] px-4 py-1.5">
        <span className="block text-[13px] font-medium leading-tight text-muted">Kalau catatan memuat</span>
        <input value={keyword} onChange={(e) => { setKeyword(e.target.value); setError('') }}
               autoComplete="off" enterKeyHint="next" placeholder="misal: gojek" maxLength={40}
               className="block w-full bg-transparent p-0 text-[18px] font-bold leading-snug text-ink placeholder:font-semibold placeholder:text-muted focus:outline-none" />
      </label>
      <p className="mb-0 mt-2 px-1 text-[13px] leading-snug text-muted">
        {dicari.length
          ? <>Cocok dengan catatan yang memuat: <b className="text-ink">{dicari.join(' + ')}</b>. Huruf besar/kecil, angka, dan urutan kata tidak berpengaruh.</>
          : 'Pakai nama toko atau kata khas dari catatan, minimal 3 huruf.'}
      </p>

      <label className="mt-3 flex min-h-[60px] flex-col justify-center rounded-2xl bg-[var(--inset)] px-4 py-1.5">
        <span className="block text-[13px] font-medium leading-tight text-muted">Sarankan kategori</span>
        <select value={sel} onChange={(e) => { const c = options.find((o) => String(o.id) === e.target.value); setCategoryId(c ? c.id : ''); setError('') }}
                className="block w-full bg-transparent py-0 pl-0 pr-10 text-[18px] font-bold leading-snug text-ink focus:outline-none">
          <option value="">Pilih kategori</option>
          {options.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
        </select>
      </label>

      {lama && (nKosong > 0 || nLain > 0) && (
        <div role="status" className="mt-3 rounded-2xl bg-[var(--inset)] px-4 py-3">
          <p className="m-0 text-[13.5px] leading-snug text-ink">
            Cocok dengan <b>{nKosong + nLain}</b> transaksi lama:{' '}
            {nKosong} belum berkategori{nLain > 0 ? `, ${nLain} sudah di kategori lain` : ''}.
          </p>
          {nLain > 0 && (
            <button type="button" role="switch" aria-checked={termasukLain} onClick={() => setTermasukLain((v) => !v)}
                    className="mt-2 flex min-h-10 w-full cursor-pointer items-center gap-3 text-left">
              <span aria-hidden="true"
                    className={'grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 ' + (termasukLain ? 'border-brand-500 bg-brand-500 text-white' : 'border-muted/50')}>
                {termasukLain && <Icon name="check" size={14} />}
              </span>
              <span className="text-[13.5px] font-semibold text-ink">Pindahkan juga yang sudah berkategori lain</span>
            </button>
          )}
        </div>
      )}

      <button className={pillBtn + ' mt-5 w-full !min-h-[52px] !text-[17px]'} disabled={busy}>
        {busy ? 'Menyimpan…' : edit ? 'Simpan perubahan' : 'Simpan aturan'}
      </button>
      {nTerapkan > 0 && (
        <button type="button" onClick={(e) => submit(e, true)} disabled={busy}
                className={pillBtn2 + ' mt-2 w-full !min-h-[52px] !text-[16px]'}>
          Simpan dan terapkan ke {nTerapkan} transaksi lama
        </button>
      )}
      {edit && (
        <button type="button" onClick={remove} disabled={busy}
                className="mt-2 min-h-[48px] w-full cursor-pointer rounded-full text-[16px] font-bold text-neg disabled:opacity-50">
          {sure ? 'Ketuk lagi untuk menghapus' : 'Hapus aturan'}
        </button>
      )}
    </form>
  )
}
