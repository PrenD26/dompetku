package id.avara.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

/* Widget layar utama "Ringkasan Avara": Total Kekayaan, sisa anggaran, bilah pemakaian,
   dan tombol Catat / Tanya AI. Tidak menghitung apa pun sendiri; hanya menggambar isi
   terakhir yang dikirim AvaraWidgetPlugin (src/lib/view/widgetPayload.js). */
public class AvaraWidgetProvider extends AppWidgetProvider {
    static final String PREF = "avara_widget";
    static final String KOSONG = "kosong";
    static final String JUDUL = "judul";
    static final String NILAI = "nilai";
    static final String LABEL2 = "label2";
    static final String NILAI2 = "nilai2";
    static final String PERSEN = "persen";
    static final String LEWAT = "lewat";
    static final String WAKTU = "waktu";
    static final String GELAP = "gelap";

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, buat(context, id));
    }

    static void segarkan(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(c, AvaraWidgetProvider.class));
        for (int id : ids) mgr.updateAppWidget(id, buat(c, id));
    }

    static RemoteViews buat(Context c, int widgetId) {
        SharedPreferences p = prefs(c);
        boolean kosong = p.getBoolean(KOSONG, true);
        boolean gelap = p.getBoolean(GELAP, true);
        int utama = Color.parseColor(gelap ? "#FFFFFF" : "#1B2A4A");
        int redup = Color.parseColor(gelap ? "#B6C2DE" : "#5C6B8A");
        int lewatWarna = Color.parseColor(gelap ? "#FF9B9B" : "#C23B3B");

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.avara_widget);
        v.setInt(R.id.avara_widget_akar, "setBackgroundResource",
                gelap ? R.drawable.avara_widget_bg_gelap : R.drawable.avara_widget_bg_terang);
        v.setTextViewText(R.id.avara_widget_judul, p.getString(JUDUL, "Ringkasan belum tersedia"));
        v.setTextViewText(R.id.avara_widget_nilai, p.getString(NILAI, "Buka Avara"));
        v.setTextColor(R.id.avara_widget_judul, redup);
        v.setTextColor(R.id.avara_widget_nilai, utama);

        String label2 = p.getString(LABEL2, "");
        String nilai2 = p.getString(NILAI2, "");
        String waktu = p.getString(WAKTU, "");
        boolean adaBaris2 = !kosong && !nilai2.isEmpty();
        v.setViewVisibility(R.id.avara_widget_baris2, adaBaris2 ? View.VISIBLE : View.GONE);
        if (adaBaris2) {
            v.setTextViewText(R.id.avara_widget_label2, label2);
            v.setTextViewText(R.id.avara_widget_nilai2, nilai2);
            v.setTextColor(R.id.avara_widget_label2, redup);
            v.setTextColor(R.id.avara_widget_nilai2, p.getBoolean(LEWAT, false) ? lewatWarna : utama);
        }

        int persen = p.getInt(PERSEN, -1);
        boolean adaBilah = !kosong && persen >= 0;
        v.setViewVisibility(R.id.avara_widget_bilah, adaBilah ? View.VISIBLE : View.GONE);
        if (adaBilah) v.setProgressBar(R.id.avara_widget_bilah, 100, Math.min(100, persen), false);

        boolean adaWaktu = !kosong && !waktu.isEmpty();
        v.setViewVisibility(R.id.avara_widget_waktu, adaWaktu ? View.VISIBLE : View.GONE);
        if (adaWaktu) {
            v.setTextViewText(R.id.avara_widget_waktu, waktu);
            v.setTextColor(R.id.avara_widget_waktu, redup);
        }

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent terbuka = PendingIntent.getActivity(c, widgetId * 10, bukaAplikasi(c), flags);
        v.setOnClickPendingIntent(R.id.avara_widget_akar, terbuka);
        v.setOnClickPendingIntent(R.id.avara_widget_catat, PendingIntent.getActivity(c, widgetId * 10 + 1,
                tautan(c, "id.avara.app://catat?jenis=keluar&t=" + System.currentTimeMillis()), flags));
        v.setOnClickPendingIntent(R.id.avara_widget_ai, PendingIntent.getActivity(c, widgetId * 10 + 2,
                tautan(c, "id.avara.app://ai?mic=1&t=" + System.currentTimeMillis()), flags));
        return v;
    }

    private static Intent bukaAplikasi(Context c) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(Intent.ACTION_MAIN);
        i.addCategory(Intent.CATEGORY_LAUNCHER);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return i;
    }

    private static Intent tautan(Context c, String url) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        i.setClass(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return i;
    }
}
