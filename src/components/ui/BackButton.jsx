import Icon from './Icon'

export default function BackButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick}
            className="inline-flex h-11 cursor-pointer items-center gap-1 rounded-full bg-white pl-3 pr-[18px] text-[14px] font-bold text-brand-600">
      <Icon name="chevron-left" size={20} />{children}
    </button>
  )
}