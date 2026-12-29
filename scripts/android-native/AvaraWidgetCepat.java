package id.avara.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/* Widget Catat cepat (4x1): empat pintasan — pengeluaran, pemasukan, Avara AI, buka aplikasi. */
public class AvaraWidgetCepat extends AvaraWidgetProvider {
    @Override
    String prefName() {
        return PREF_CEPAT;
    }

    @Override
    int layoutId() {
        return R.layout.avara_widget_cepat;
    }

    @Override
    void isi(Context c, RemoteViews v, SharedPreferences p, int widgetId) {
        boolean gelap = p.getBoolean("gelap", true);
        int utama = warna(gelap, "#FFFFFF", "#15213D");
        latar(v, gelap, R.drawable.avara_widget_bg_cepat_gelap, R.drawable.avara_widget_bg_cepat_terang);
        v.setTextColor(R.id.avara_widget_cepat_label_keluar, utama);
        v.setTextColor(R.id.avara_widget_cepat_label_masuk, utama);
        v.setTextColor(R.id.avara_widget_cepat_label_ai, utama);
        v.setTextColor(R.id.avara_widget_cepat_label_buka, utama);

        long t = System.currentTimeMillis();
        v.setOnClickPendingIntent(R.id.avara_widget_akar, keAplikasi(c, widgetId * 10));
        v.setOnClickPendingIntent(R.id.avara_widget_cepat_keluar, keTautan(c, widgetId * 10 + 1,
                "id.avara.app://catat?jenis=keluar&t=" + t));
        v.setOnClickPendingIntent(R.id.avara_widget_cepat_masuk, keTautan(c, widgetId * 10 + 2,
                "id.avara.app://catat?jenis=masuk&t=" + t));
        v.setOnClickPendingIntent(R.id.avara_widget_cepat_ai, keTautan(c, widgetId * 10 + 3,
                "id.avara.app://ai?mic=1&t=" + t));
        v.setOnClickPendingIntent(R.id.avara_widget_cepat_buka, keAplikasi(c, widgetId * 10 + 4));
    }
}
