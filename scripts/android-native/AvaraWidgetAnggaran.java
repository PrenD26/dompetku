package id.avara.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

/* Widget Anggaran (4x2): sisa anggaran, bilah pemakaian, jatah harian, dan dompet bergambar. */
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

        int bgGelap = R.drawable.avara_widget_bg_anggaran_gelap;
        int bgTerang = R.drawable.avara_widget_bg_anggaran_terang;
        int dompet = R.drawable.avara_widget_dompet_netral;
        String status = "";
        if ("aman".equals(nada)) {
            bgGelap = R.drawable.avara_widget_bg_anggaran_aman_gelap;
            bgTerang = R.drawable.avara_widget_bg_anggaran_aman_terang;
            dompet = R.drawable.avara_widget_dompet_aman;
            status = "Aman";
        } else if ("waspada".equals(nada)) {
            bgGelap = R.drawable.avara_widget_bg_anggaran_waspada_gelap;
            bgTerang = R.drawable.avara_widget_bg_anggaran_waspada_terang;
            dompet = R.drawable.avara_widget_dompet_waspada;
            status = "Mepet";
        } else if ("lewat".equals(nada)) {
            bgGelap = R.drawable.avara_widget_bg_anggaran_lewat_gelap;
            bgTerang = R.drawable.avara_widget_bg_anggaran_lewat_terang;
            dompet = R.drawable.avara_widget_dompet_lewat;
        }
        latar(v, gelap, bgGelap, bgTerang);
        v.setImageViewResource(R.id.avara_widget_anggaran_gambar, dompet);
        v.setTextViewText(R.id.avara_widget_anggaran_judul, teks(p, "judul", "Anggaran"));
        v.setTextViewText(R.id.avara_widget_anggaran_label, teks(p, "label", "Belum ada anggaran"));
        v.setTextViewText(R.id.avara_widget_anggaran_nilai, teks(p, "nilai", "Buka Avara"));
        v.setTextColor(R.id.avara_widget_anggaran_judul, redup);
        v.setTextColor(R.id.avara_widget_anggaran_label, redup);
        v.setTextColor(R.id.avara_widget_anggaran_nilai, "lewat".equals(nada) ? aksen : utama);

        int persen = p.getInt("persen", -1);
        v.setViewVisibility(R.id.avara_widget_anggaran_bilah, persen < 0 ? View.GONE : View.VISIBLE);
        if (persen >= 0) {
            v.setImageViewBitmap(R.id.avara_widget_anggaran_bilah, bilahBitmap(c, persen, track, aksen));
        }

        String perHari = teks(p, "perHari", "Buka Avara untuk menyegarkan");
        if (!status.isEmpty()) perHari = perHari.isEmpty() ? status : status + " · " + perHari;
        v.setTextViewText(R.id.avara_widget_anggaran_perhari, perHari);
        v.setTextColor(R.id.avara_widget_anggaran_perhari, aksen);
        v.setViewVisibility(R.id.avara_widget_anggaran_perhari, perHari.isEmpty() ? View.GONE : View.VISIBLE);

        String kaki = persen < 0 ? "" : teks(p, "ringTeks", "") + " terpakai";
        String sampai = teks(p, "sampai", "");
        if (!sampai.isEmpty()) kaki = kaki.isEmpty() ? sampai : kaki + " · " + sampai;
        v.setTextViewText(R.id.avara_widget_anggaran_sampai, kaki);
        v.setTextColor(R.id.avara_widget_anggaran_sampai, redup);
        v.setViewVisibility(R.id.avara_widget_anggaran_sampai, kaki.isEmpty() ? View.GONE : View.VISIBLE);

        v.setOnClickPendingIntent(R.id.avara_widget_akar, keAplikasi(c, widgetId * 10));
    }
}
