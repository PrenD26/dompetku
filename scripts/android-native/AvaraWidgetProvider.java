package id.avara.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

/* Induk semua widget layar utama Avara. Provider ini sendiri adalah widget "Ringkasan Avara"
   (Total Kekayaan + sisa anggaran + tombol Catat / Tanya AI); widget lain memperluas kelas
   ini dengan layout, prefs, dan gambar sendiri. Tidak ada yang menghitung angka di sini: isi
   teks datang dari JS (src/lib/view/widgetPayload.js) lalu disimpan AvaraWidgetPlugin. */
public class AvaraWidgetProvider extends AppWidgetProvider {
    static final String PREF = "avara_widget";
    static final String PREF_KEKAYAAN = "avara_widget_kekayaan";
    static final String PREF_ANGGARAN = "avara_widget_anggaran";
    static final String PREF_TUJUAN = "avara_widget_tujuan";
    static final String PREF_BULAN = "avara_widget_bulan";
    static final String PREF_CEPAT = "avara_widget_cepat";

    static final String[] ALL_PREFS = {
        PREF, PREF_KEKAYAAN, PREF_ANGGARAN, PREF_TUJUAN, PREF_BULAN, PREF_CEPAT
    };

    static SharedPreferences prefs(Context c, String name) {
        return c.getSharedPreferences(name, Context.MODE_PRIVATE);
    }

    static String prefFor(String jenis) {
        if (jenis == null) return null;
        switch (jenis) {
            case "ringkasan": return PREF;
            case "kekayaan": return PREF_KEKAYAAN;
            case "anggaran": return PREF_ANGGARAN;
            case "tujuan": return PREF_TUJUAN;
            case "bulan": return PREF_BULAN;
            case "cepat": return PREF_CEPAT;
            default: return null;
        }
    }

    static Class<?> kelas(String jenis) {
        if ("kekayaan".equals(jenis)) return AvaraWidgetKekayaan.class;
        if ("anggaran".equals(jenis)) return AvaraWidgetAnggaran.class;
        if ("tujuan".equals(jenis)) return AvaraWidgetTujuan.class;
        if ("bulan".equals(jenis)) return AvaraWidgetBulan.class;
        if ("cepat".equals(jenis)) return AvaraWidgetCepat.class;
        return AvaraWidgetProvider.class;
    }

    String prefName() {
        return PREF;
    }

    int layoutId() {
        return R.layout.avara_widget;
    }

    void isi(Context c, RemoteViews v, SharedPreferences p, int widgetId) {
        isiRingkasan(c, v, p, widgetId);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, buat(context, id));
    }

    RemoteViews buat(Context c, int widgetId) {
        SharedPreferences p = prefs(c, prefName());
        RemoteViews v = new RemoteViews(c.getPackageName(), layoutId());
        isi(c, v, p, widgetId);
        return v;
    }

    static void segarkan(Context c, AvaraWidgetProvider p) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        ComponentName cn = new ComponentName(c, p.getClass());
        for (int id : mgr.getAppWidgetIds(cn)) mgr.updateAppWidget(id, p.buat(c, id));
    }

    static void segarkanSemua(Context c) {
        segarkan(c, new AvaraWidgetProvider());
        segarkan(c, new AvaraWidgetKekayaan());
        segarkan(c, new AvaraWidgetAnggaran());
        segarkan(c, new AvaraWidgetTujuan());
        segarkan(c, new AvaraWidgetBulan());
        segarkan(c, new AvaraWidgetCepat());
    }

    static String teks(SharedPreferences p, String key, String def) {
        String s = p.getString(key, def);
        return s == null ? def : s;
    }

    static int warna(boolean gelap, String gelapHex, String terangHex) {
        return Color.parseColor(gelap ? gelapHex : terangHex);
    }

    static void latar(RemoteViews v, boolean gelap, int gelapRes, int terangRes) {
        v.setInt(R.id.avara_widget_akar, "setBackgroundResource", gelap ? gelapRes : terangRes);
    }

    static int idPill(boolean gelap, String w) {
        if ("hijau".equals(w)) return gelap ? R.drawable.avara_widget_pill_hijau : R.drawable.avara_widget_pill_hijau_terang;
        if ("merah".equals(w)) return gelap ? R.drawable.avara_widget_pill_merah : R.drawable.avara_widget_pill_merah_terang;
        if ("ungu".equals(w)) return gelap ? R.drawable.avara_widget_pill_ungu : R.drawable.avara_widget_pill_ungu_terang;
        return gelap ? R.drawable.avara_widget_pill_netral : R.drawable.avara_widget_pill_netral_terang;
    }

    static int warnaPill(boolean gelap, String w) {
        if ("hijau".equals(w)) return warna(gelap, "#B9F6D4", "#0F6B44");
        if ("merah".equals(w)) return warna(gelap, "#FFC2C2", "#A52A2A");
        if ("ungu".equals(w)) return warna(gelap, "#E2D4FF", "#5B37A8");
        return warna(gelap, "#D7E1F5", "#4A5A7A");
    }

    private static int flagPending() {
        return PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
    }

    static PendingIntent keAplikasi(Context c, int requestCode) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(Intent.ACTION_MAIN);
        i.addCategory(Intent.CATEGORY_LAUNCHER);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, requestCode, i, flagPending());
    }

    static PendingIntent keTautan(Context c, int requestCode, String url) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        i.setClass(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, requestCode, i, flagPending());
    }

    /* Cincin progres bulat untuk widget Anggaran. Digambar ke bitmap karena RemoteViews
       tidak bisa membuat lengkungan sendiri. */
    static Bitmap ringBitmap(Context c, int sizeDp, int persen, int warnaTrack, int warnaIsi, int tebalDp) {
        float d = c.getResources().getDisplayMetrics().density;
        int size = Math.max(1, Math.round(sizeDp * d));
        int tebal = Math.max(1, Math.round(tebalDp * d));
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(bmp);
        float pad = tebal / 2f + 0.5f;
        RectF kotak = new RectF(pad, pad, size - pad, size - pad);
        Paint track = new Paint(Paint.ANTI_ALIAS_FLAG);
        track.setStyle(Paint.Style.STROKE);
        track.setStrokeWidth(tebal);
        track.setStrokeCap(Paint.Cap.ROUND);
        track.setColor(warnaTrack);
        cv.drawArc(kotak, 0f, 360f, false, track);
        if (persen > 0) {
            Paint isi = new Paint(Paint.ANTI_ALIAS_FLAG);
            isi.setStyle(Paint.Style.STROKE);
            isi.setStrokeWidth(tebal);
            isi.setStrokeCap(Paint.Cap.ROUND);
            isi.setColor(warnaIsi);
            float sweep = Math.max(1, Math.min(100, persen)) / 100f * 360f;
            cv.drawArc(kotak, -90f, sweep, false, isi);
        }
        return bmp;
    }

    /* ---- Ringkasan Avara (4x2) ---- */
    static void isiRingkasan(Context c, RemoteViews v, SharedPreferences p, int widgetId) {
        boolean kosong = p.getBoolean("kosong", true);
        boolean gelap = p.getBoolean("gelap", true);
        int utama = warna(gelap, "#FFFFFF", "#15213D");
        int redup = warna(gelap, "#B6C2DE", "#5C6B8A");
        int merah = warna(gelap, "#FF9B9B", "#C23B3B");
        latar(v, gelap, R.drawable.avara_widget_bg_gelap, R.drawable.avara_widget_bg_terang);
        v.setTextViewText(R.id.avara_widget_judul, teks(p, "judul", "Ringkasan belum tersedia"));
        v.setTextViewText(R.id.avara_widget_nilai, teks(p, "nilai", "Buka Avara"));
        v.setTextColor(R.id.avara_widget_judul, redup);
        v.setTextColor(R.id.avara_widget_nilai, utama);

        String label2 = teks(p, "label2", "");
        String nilai2 = teks(p, "nilai2", "");
        boolean adaBaris2 = !label2.isEmpty() || !nilai2.isEmpty();
        v.setViewVisibility(R.id.avara_widget_baris2, adaBaris2 ? View.VISIBLE : View.GONE);
        if (adaBaris2) {
            v.setTextViewText(R.id.avara_widget_label2, label2);
            v.setTextViewText(R.id.avara_widget_nilai2, nilai2);
            v.setTextColor(R.id.avara_widget_label2, redup);
            v.setTextColor(R.id.avara_widget_nilai2, p.getBoolean("lewat", false) ? merah : utama);
            v.setViewVisibility(R.id.avara_widget_nilai2, nilai2.isEmpty() ? View.GONE : View.VISIBLE);
        }

        int persen = p.getInt("persen", -1);
        boolean adaBilah = !kosong && persen >= 0;
        v.setViewVisibility(R.id.avara_widget_bilah, adaBilah ? View.VISIBLE : View.GONE);
        if (adaBilah) v.setProgressBar(R.id.avara_widget_bilah, 100, Math.max(0, Math.min(100, persen)), false);

        String waktu = teks(p, "waktu", "");
        boolean adaWaktu = !kosong && !waktu.isEmpty();
        v.setViewVisibility(R.id.avara_widget_waktu, adaWaktu ? View.VISIBLE : View.GONE);
        if (adaWaktu) {
            v.setTextViewText(R.id.avara_widget_waktu, waktu);
            v.setTextColor(R.id.avara_widget_waktu, redup);
        }

        long t = System.currentTimeMillis();
        v.setOnClickPendingIntent(R.id.avara_widget_akar, keAplikasi(c, widgetId * 10));
        v.setOnClickPendingIntent(R.id.avara_widget_catat, keTautan(c, widgetId * 10 + 1,
                "id.avara.app://catat?jenis=keluar&t=" + t));
        v.setOnClickPendingIntent(R.id.avara_widget_ai, keTautan(c, widgetId * 10 + 2,
                "id.avara.app://ai?mic=1&t=" + t));
    }
}
