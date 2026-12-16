/* Ilustrasi kecil di judul kartu yang isinya tetap lengkap (gaya Ilustrasi). */
import { useWidgetStyle } from '../../lib/view/widgetStyle'
import WidgetArt from './WidgetArt'

export default function WidgetBadge({ name }) {
  if (useWidgetStyle() !== 'ilustrasi') return null
  return <WidgetArt name={name} size={28} className="mr-1.5 inline-block align-middle" />
}
