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
        boolean selesai = p.getBoolean("selesai", false) && !p.getBoolean("samar", false);
        int persen = p.getInt("persen", -1);
        latar(v, gelap,
                selesai ? R.drawable.avara_widget_bg_tujuan_selesai_gelap : R.drawable.avara_widget_bg_tujuan_jalan_gelap,
                selesai ? R.drawable.avara_widget_bg_tujuan_selesai_terang : R.drawable.avara_widget_bg_tujuan_jalan_terang);
        /* Belum ada tujuan: kembali ke latar polos. */
        if (!ada) latar(v, gelap, R.drawable.avara_widget_bg_tujuan_gelap, R.drawable.avara_widget_bg_tujuan_terang);
        v.setImageViewResource(R.id.avara_widget_tujuan_gambar, toples(persen, selesai));

        /* Tanpa nominal (belum ada tujuan / belum dimuat), nama tampil sebagai tulisan besar. */
        String nama = teks(p, "nama", "Buka Avara");
        String nilai = teks(p, "nilai", "");
        boolean adaNilai = !nilai.isEmpty();
        String dari = adaNilai ? teks(p, "dari", "") : teks(p, "sub", "Buka Avara untuk menyegarkan");
        v.setTextViewText(R.id.avara_widget_tujuan_judul, teks(p, "judul", "Tujuan"));
        v.setTextViewText(R.id.avara_widget_tujuan_nama, adaNilai ? nama : teks(p, "judul", "Tujuan"));
        v.setTextViewText(R.id.avara_widget_tujuan_nilai, adaNilai ? nilai : nama);
        v.setTextViewText(R.id.avara_widget_tujuan_sub, dari);
        v.setViewVisibility(R.id.avara_widget_tujuan_sub, dari.isEmpty() ? View.GONE : View.VISIBLE);
        v.setTextColor(R.id.avara_widget_tujuan_nama, redup);
        v.setTextColor(R.id.avara_widget_tujuan_nilai, utama);
        v.setTextColor(R.id.avara_widget_tujuan_sub, redup);

        int aksen = selesai ? warna(gelap, "#7CE6CE", "#0F6B44") : warna(gelap, "#C9B5FF", "#6A45C4");
        boolean adaBilah = ada && persen >= 0;
        v.setViewVisibility(R.id.avara_widget_tujuan_bilah, adaBilah ? View.VISIBLE : View.GONE);
        if (adaBilah) {
            int track = warna(gelap, "#29FFFFFF", "#221F1738");
            v.setImageViewBitmap(R.id.avara_widget_tujuan_bilah, bilahBitmap(c, persen, track, aksen));
        }
        String kaki = adaBilah ? teks(p, "persenTeks", "") + " terkumpul" : "";
        v.setTextViewText(R.id.avara_widget_tujuan_persen, kaki);
        v.setTextColor(R.id.avara_widget_tujuan_persen, aksen);
        v.setViewVisibility(R.id.avara_widget_tujuan_persen, kaki.isEmpty() ? View.GONE : View.VISIBLE);

        v.setOnClickPendingIntent(R.id.avara_widget_akar, keAplikasi(c, widgetId * 10));
    }

    /* Isi toples mengikuti progres. Mode samar (persen -1) menampilkan toples kosong. */
    private static int toples(int persen, boolean selesai) {
        if (selesai && persen >= 0) return R.drawable.avara_widget_toples_selesai;
        if (persen <= 0) return R.drawable.avara_widget_toples_0;
        if (persen < 30) return R.drawable.avara_widget_toples_1;
        if (persen < 50) return R.drawable.avara_widget_toples_2;
        if (persen < 70) return R.drawable.avara_widget_toples_3;
        return R.drawable.avara_widget_toples_4;
    }
}
