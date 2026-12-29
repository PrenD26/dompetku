package id.avara.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/* Widget Kekayaan (2x2): Total Kekayaan dan perubahan bulan kalender ini. */
public class AvaraWidgetKekayaan extends AvaraWidgetProvider {
    @Override
    String prefName() {
        return PREF_KEKAYAAN;
    }

    @Override
    int layoutId() {
        return R.layout.avara_widget_kekayaan;
    }

    @Override
    void isi(Context c, RemoteViews v, SharedPreferences p, int widgetId) {
        boolean gelap = p.getBoolean("gelap", true);
        int utama = warna(gelap, "#FFFFFF", "#15213D");
        int redup = warna(gelap, "#A9BBE2", "#66738F");
        latar(v, gelap, R.drawable.avara_widget_bg_kekayaan_gelap, R.drawable.avara_widget_bg_kekayaan_terang);
        v.setTextViewText(R.id.avara_widget_kekayaan_judul, teks(p, "judul", "Total Kekayaan"));
        v.setTextViewText(R.id.avara_widget_kekayaan_nilai, teks(p, "nilai", "Buka Avara"));
        v.setTextViewText(R.id.avara_widget_kekayaan_sub, teks(p, "sub", "Buka Avara untuk menyegarkan"));
        v.setTextColor(R.id.avara_widget_kekayaan_judul, redup);
        v.setTextColor(R.id.avara_widget_kekayaan_nilai, utama);
        v.setTextColor(R.id.avara_widget_kekayaan_sub, redup);

        String nada = teks(p, "warna", "netral");
        v.setTextViewText(R.id.avara_widget_kekayaan_delta, teks(p, "delta", "—"));
        v.setInt(R.id.avara_widget_kekayaan_delta, "setBackgroundResource", idPill(gelap, nada));
        v.setTextColor(R.id.avara_widget_kekayaan_delta, warnaPill(gelap, nada));
        v.setOnClickPendingIntent(R.id.avara_widget_akar, keAplikasi(c, widgetId * 10));
    }
}
