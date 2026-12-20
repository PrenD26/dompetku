package id.avara.app;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/* Warna latar jendela Android = warna kanvas tema Avara (`--base`: terang, gelap, atau AMOLED).
   Tanpa ini jendela memakai warna bawaan sistem (hitam di HP bermode gelap) selama WebView belum menggambar
   halaman pertama, jadi layar buka tampil hitam dulu baru berganti ke warna tema. Warna terakhir disimpan
   di SharedPreferences dan dibaca MainActivity pada pembukaan berikutnya, sebelum frame pertama.
   Dipasang oleh scripts/android-setup.mjs. */
@CapacitorPlugin(name = "AvaraTema")
public class AvaraTemaPlugin extends Plugin {
    private static final String PREF = "avara_tema";
    private static final String KEY = "warna";
    /* Tema terang bawaan (#F2F2F2): dipakai pada pembukaan pertama, sebelum ada warna tersimpan. */
    static final int BAWAAN = 0xFFF2F2F2;

    static int tersimpan(Context ctx) {
        return ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getInt(KEY, BAWAAN);
    }

    static void terapkan(Activity a, WebView web, int warna) {
        a.getWindow().setBackgroundDrawable(new ColorDrawable(warna));
        a.getWindow().getDecorView().setBackgroundColor(warna);
        if (web != null) web.setBackgroundColor(warna);
    }

    /* { hex: "#RRGGBB" }: simpan untuk pembukaan berikutnya dan terapkan sekarang. */
    @PluginMethod
    public void warna(PluginCall call) {
        final String hex = call.getString("hex");
        Integer parsed = null;
        try { parsed = Color.parseColor(hex); } catch (Exception e) { /* hex kosong atau tak valid */ }
        if (parsed == null) { call.reject("warna tidak valid"); return; }
        final int warna = parsed | 0xFF000000;
        getContext().getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putInt(KEY, warna).apply();
        final Activity a = getActivity();
        if (a != null) {
            /* WebView TIDAK disentuh saat aplikasi berjalan: mengganti warna latarnya ketika sudah menggambar membuat
               halaman utama tidak dicat ulang sepenuhnya setelah ganti tema (latar lama tertinggal). Warna WebView
               cukup diterapkan saat pembukaan (MainActivity), jendela dan decor aman diganti kapan saja. */
            a.runOnUiThread(() -> terapkan(a, null, warna));
        }
        call.resolve();
    }
}
