/* Tata letak kartu Ringkasan: urutan, sembunyi, ukuran, tumpukan, mode atur. */
import { useEffect, useRef, useState } from 'react'
import {
  defaultLayout, isDefault, leaveStack, moveTo, moveWidget, plan, readLayout,
  pairMap, setSize, setTujuan, sizeOf, stackCandidates, stackOf, stackWith, toRows, toggleHidden, unstack, writeLayout,
} from '../../lib/finance/ringkasan'

export function useRingkasanLayout({ userId, tab, avail }) {
  /* Tata letak Ringkasan (urutan, sembunyikan, ukuran, tumpukan) — lib/ringkasan.js.
     Disimpan per pengguna di perangkat ini. Mode atur ditutup saat pindah menu
     supaya tidak "tertinggal" aktif saat pengguna kembali. */
  const [layout, setLayout] = useState(() => readLayout(userId))
  const [editing, setEditing] = useState(false)
  /* Updater harus mengembalikan tata letak. Hasil lain (mis. fungsi global bernama sama yang
     mengembalikan undefined) DITOLAK: dulu `setLayout(undefined)` membuat `plan()` melempar galat
     dan seluruh layar jadi kosong hitam setelah widget diseret. */
  const changeLayout = (fn) => {
    const next = fn(layout)
    if (!next || typeof next !== 'object' || next === layout) return
    setLayout(next)
    writeLayout(userId, next)
  }
  useEffect(() => { if (tab !== 'ringkasan') setEditing(false) }, [tab])
  const layoutAwal = useRef(layout)
  useEffect(() => { if (editing) layoutAwal.current = layout }, [editing]) // eslint-disable-line react-hooks/exhaustive-deps
  const [selId, setSelId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [stackSheet, setStackSheet] = useState(false)
  useEffect(() => { if (!editing) { setSelId(null); setAdding(false); setStackSheet(false) } }, [editing])

  const lay = plan(layout, avail)
  const rows = editing ? [] : toRows(lay.shown)
  const movable = new Set(lay.shown.flatMap((it) => (it.kind === 'stack' ? it.ids : [it.id])))
  const shownIds = lay.shown.map((it) => it.id)
  const pairs = pairMap(lay.shown)
  const selected = editing && selId && shownIds.includes(selId) ? selId : null
  const selectedItem = selected ? lay.shown.find((it) => it.id === selected) : null

  const hideWidget = (id) => {
    changeLayout((l) => toggleHidden(l, id))
    setSelId((cur) => (cur === id ? null : cur))
  }
  const stackSelected = (others) => {
    const next = stackWith(layout, selected, others, avail)
    if (next === layout) return
    changeLayout(() => next)
    setSelId(stackOf(next, selected)?.find((x) => avail.has(x) && !next.hidden.includes(x)) ?? selected)
  }
  const leaveSelected = (id) => {
    const rest = selectedItem.ids.filter((x) => x !== id)
    changeLayout((l) => leaveStack(l, id))
    setSelId(rest.length >= 2 ? rest[0] : id)
  }
  const splitSelected = () => changeLayout((l) => unstack(l, selected))
  const candidates = selected ? stackCandidates(layout, selected, avail) : []

  return {
    layout, editing, setEditing, changeLayout, layoutAwal,
    selId, setSelId, adding, setAdding, stackSheet, setStackSheet,
    lay, rows, movable, shownIds, pairs, selected, selectedItem,
    hideWidget, stackSelected, leaveSelected, splitSelected, candidates,
    sizeOf, isDefault, defaultLayout, moveWidget, moveTo, setSize, setTujuan, toggleHidden,
  }
}
