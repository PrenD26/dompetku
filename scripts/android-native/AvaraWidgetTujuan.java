package id.avara.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

/* Widget Tujuan (4x2): progres satu tujuan tabungan yang paling dekat selesai. */
public class AvaraWidgetTujuan extends AvaraWidgetProvider {
    @Override
    String prefName() {
        return PREF_TUJUAN;
    }

    @Override
    int layoutId() {
        return R.layout.avara_widget_tujuan;
    }

    @Override
    void isi(Context c, RemoteViews v, SharedPreferences p, int widgetId) {
        boolean gelap = p.getBoolean("gelap", true);
        boolean ada = p.getBoolean("ada", false);
        int utama = warna(gelap, "#FFFFFF", "#1F1738");
        int redup = warna(gelap, "#C7BCE8", "#6E6488");
        latar(v, gelap, R.drawable.avara_widget_bg_tujuan_gelap, R.drawable.avara_widget_bg_tujuan_terang);
        v.setTextViewText(R.id.avara_widget_tujuan_judul, teks(p, "judul", "Tujuan"));
        v.setTextViewText(R.id.avara_widget_tujuan_nama, teks(p, "nama", "Buka Avara"));
        v.setTextViewText(R.id.avara_widget_tujuan_sub, teks(p, "sub", "Buka Avara untuk menyegarkan"));
        v.setTextColor(R.id.avara_widget_tujuan_judul, redup);
        v.setTextColor(R.id.avara_widget_tujuan_nama, utama);
        v.setTextColor(R.id.avara_widget_tujuan_sub, redup);

        String nada = teks(p, "warna", "netral");
        String persenTeks = teks(p, "persenTeks", "");
        boolean tampilPill = ada && !persenTeks.isEmpty();
        v.setViewVisibility(R.id.avara_widget_tujuan_persen, tampilPill ? View.VISIBLE : View.GONE);
        if (tampilPill) {
            v.setTextViewText(R.id.avara_widget_tujuan_persen, persenTeks);
            v.setInt(R.id.avara_widget_tujuan_persen, "setBackgroundResource", idPill(gelap, nada));
            v.setTextColor(R.id.avara_widget_tujuan_persen, warnaPill(gelap, nada));
        }

        int persen = p.getInt("persen", -1);
        boolean adaBilah = persen >= 0;
        v.setViewVisibility(R.id.avara_widget_tujuan_bilah, adaBilah ? View.VISIBLE : View.GONE);
        if (adaBilah) v.setProgressBar(R.id.avara_widget_tujuan_bilah, 100, Math.max(0, Math.min(100, persen)), false);

        v.setOnClickPendingIntent(R.id.avara_widget_akar, keAplikasi(c, widgetId * 10));
    }
}
