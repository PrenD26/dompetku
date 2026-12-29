package id.avara.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

/* Widget Anggaran (4x2): cincin persen terpakai, sisa anggaran, dan jatah harian. */
public class AvaraWidgetAnggaran extends AvaraWidgetProvider {
    @Override
    String prefName() {
        return PREF_ANGGARAN;
    }

    @Override
    int layoutId() {
        return R.layout.avara_widget_anggaran;
    }

    @Override
    void isi(Context c, RemoteViews v, SharedPreferences p, int widgetId) {
        boolean gelap = p.getBoolean("gelap", true);
        String nada = teks(p, "nada", "kosong");
        int utama = warna(gelap, "#FFFFFF", "#102A33");
        int redup = warna(gelap, "#B5D7E2", "#5C7884");
        int aksen;
        if ("lewat".equals(nada)) aksen = warna(gelap, "#FF7B7B", "#D64B4B");
        else if ("waspada".equals(nada)) aksen = warna(gelap, "#FFB454", "#D97706");
        else if ("aman".equals(nada)) aksen = warna(gelap, "#5BE0C0", "#0E8F78");
        else aksen = warna(gelap, "#8FA7B8", "#7C8BA6");
        int track = warna(gelap, "#33FFFFFF", "#22102A33");

        latar(v, gelap, R.drawable.avara_widget_bg_anggaran_gelap, R.drawable.avara_widget_bg_anggaran_terang);
        v.setTextViewText(R.id.avara_widget_anggaran_judul, teks(p, "judul", "Anggaran"));
        v.setTextViewText(R.id.avara_widget_anggaran_label, teks(p, "label", "Belum ada anggaran"));
        v.setTextViewText(R.id.avara_widget_anggaran_nilai, teks(p, "nilai", "Buka Avara"));
        v.setTextColor(R.id.avara_widget_anggaran_judul, redup);
        v.setTextColor(R.id.avara_widget_anggaran_label, redup);
        v.setTextColor(R.id.avara_widget_anggaran_nilai, "lewat".equals(nada) ? aksen : utama);

        int persen = p.getInt("persen", -1);
        int sweep = persen < 0 ? 0 : Math.min(100, persen);
        v.setImageViewBitmap(R.id.avara_widget_anggaran_ring,
                ringBitmap(c, 80, sweep, track, aksen, 7));
        v.setTextViewText(R.id.avara_widget_anggaran_ring_teks, teks(p, "ringTeks", "—"));
        v.setTextColor(R.id.avara_widget_anggaran_ring_teks, aksen);
        String ringSub = teks(p, "ringSub", "");
        v.setTextViewText(R.id.avara_widget_anggaran_ring_sub, ringSub);
        v.setTextColor(R.id.avara_widget_anggaran_ring_sub, redup);
        v.setViewVisibility(R.id.avara_widget_anggaran_ring_sub, ringSub.isEmpty() ? View.GONE : View.VISIBLE);

        String perHari = teks(p, "perHari", "Buka Avara untuk menyegarkan");
        v.setTextViewText(R.id.avara_widget_anggaran_perhari, perHari);
        v.setTextColor(R.id.avara_widget_anggaran_perhari, aksen);
        v.setViewVisibility(R.id.avara_widget_anggaran_perhari, perHari.isEmpty() ? View.GONE : View.VISIBLE);

        String sampai = teks(p, "sampai", "");
        v.setTextViewText(R.id.avara_widget_anggaran_sampai, sampai);
        v.setTextColor(R.id.avara_widget_anggaran_sampai, redup);
        v.setViewVisibility(R.id.avara_widget_anggaran_sampai, sampai.isEmpty() ? View.GONE : View.VISIBLE);

        v.setOnClickPendingIntent(R.id.avara_widget_akar, keAplikasi(c, widgetId * 10));
    }
}
