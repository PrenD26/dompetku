package id.avara.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/* Widget Bulan ini (2x2): pengeluaran bulan kalender ini dibanding bulan lalu. */
public class AvaraWidgetBulan extends AvaraWidgetProvider {
    @Override
    String prefName() {
        return PREF_BULAN;
    }

    @Override
    int layoutId() {
        return R.layout.avara_widget_bulan;
    }

    @Override
    void isi(Context c, RemoteViews v, SharedPreferences p, int widgetId) {
        boolean gelap = p.getBoolean("gelap", true);
        int utama = warna(gelap, "#FFFFFF", "#2A1626");
        int redup = warna(gelap, "#E6C3D8", "#7A5A6D");
        latar(v, gelap, R.drawable.avara_widget_bg_bulan_gelap, R.drawable.avara_widget_bg_bulan_terang);
        v.setTextViewText(R.id.avara_widget_bulan_judul, teks(p, "judul", "Bulan ini"));
        v.setTextViewText(R.id.avara_widget_bulan_nilai, teks(p, "nilai", "Buka Avara"));
        v.setTextViewText(R.id.avara_widget_bulan_sub, teks(p, "sub", "Buka Avara untuk menyegarkan"));
        v.setTextColor(R.id.avara_widget_bulan_judul, redup);
        v.setTextColor(R.id.avara_widget_bulan_nilai, utama);
        v.setTextColor(R.id.avara_widget_bulan_sub, redup);

        String nada = teks(p, "warna", "netral");
        v.setTextViewText(R.id.avara_widget_bulan_delta, teks(p, "delta", "—"));
        v.setInt(R.id.avara_widget_bulan_delta, "setBackgroundResource", idPill(gelap, nada));
        v.setTextColor(R.id.avara_widget_bulan_delta, warnaPill(gelap, nada));
        v.setOnClickPendingIntent(R.id.avara_widget_akar, keAplikasi(c, widgetId * 10));
    }
}
