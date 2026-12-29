package id.avara.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/* Jembatan antara halaman Ringkasan (JS) dan widget layar utama Android. Isi widget sudah
   diformat di JS (src/lib/view/widgetPayload.js); plugin ini hanya menyimpannya di prefs
   internal aplikasi lalu meminta AvaraWidgetProvider menggambar ulang semua widget.
   Dipasang oleh scripts/android-setup.mjs (lewat MainActivity.java). */
@CapacitorPlugin(name = "AvaraWidget")
public class AvaraWidgetPlugin extends Plugin {

    @PluginMethod
    public void perbarui(PluginCall call) {
        Context c = getContext();
        SharedPreferences.Editor e = AvaraWidgetProvider.prefs(c).edit();
        Boolean kosong = call.getBoolean("kosong", false);
        Boolean lewat = call.getBoolean("lewat", false);
        Boolean gelap = call.getBoolean("gelap", true);
        Integer persen = call.getInt("persen", -1);
        int p = persen == null ? -1 : Math.max(-1, Math.min(100, persen));
        e.putBoolean(AvaraWidgetProvider.KOSONG, Boolean.TRUE.equals(kosong));
        e.putString(AvaraWidgetProvider.JUDUL, teks(call.getString("judul", "Ringkasan belum tersedia")));
        e.putString(AvaraWidgetProvider.NILAI, teks(call.getString("nilai", "Buka Avara")));
        e.putString(AvaraWidgetProvider.LABEL2, teks(call.getString("label2", "")));
        e.putString(AvaraWidgetProvider.NILAI2, teks(call.getString("nilai2", "")));
        e.putInt(AvaraWidgetProvider.PERSEN, p);
        e.putBoolean(AvaraWidgetProvider.LEWAT, Boolean.TRUE.equals(lewat));
        e.putString(AvaraWidgetProvider.WAKTU, teks(call.getString("waktu", "")));
        e.putBoolean(AvaraWidgetProvider.GELAP, gelap == null || gelap);
        e.apply();
        AvaraWidgetProvider.segarkan(c);
        call.resolve();
    }

    /* Kosongkan saat keluar akun: prefs dihapus dan widget kembali ke keadaan "Buka Avara". */
    @PluginMethod
    public void hapus(PluginCall call) {
        Context c = getContext();
        AvaraWidgetProvider.prefs(c).edit().clear().apply();
        AvaraWidgetProvider.segarkan(c);
        call.resolve();
    }

    /* Minta dialog sistem untuk memasang widget (Android 8+). Peluncur lama tidak mendukung. */
    @PluginMethod
    public void pasang(PluginCall call) {
        Context c = getContext();
        JSObject ret = new JSObject();
        if (Build.VERSION.SDK_INT < 26) {
            ret.put("didukung", false);
            call.resolve(ret);
            return;
        }
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        boolean didukung = mgr.isRequestPinAppWidgetSupported();
        ret.put("didukung", didukung);
        if (didukung) {
            ComponentName cn = new ComponentName(c, AvaraWidgetProvider.class);
            ret.put("diminta", mgr.requestPinAppWidget(cn, null, null));
        }
        call.resolve(ret);
    }

    /* Batasi panjang teks supaya prefs widget tetap kecil. */
    private static String teks(String s) {
        if (s == null) return "";
        return s.length() > 80 ? s.substring(0, 80) : s;
    }
}
