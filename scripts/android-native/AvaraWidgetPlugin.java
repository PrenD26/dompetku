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
import java.util.Iterator;
import org.json.JSONObject;

/* Jembatan antara halaman Ringkasan (JS) dan semua widget layar utama Android. Isi widget
   sudah diformat di JS (src/lib/view/widgetPayload.js); plugin ini hanya menyimpannya di
   prefs internal aplikasi (satu prefs per jenis widget) lalu meminta provider menggambar
   ulang. Dipasang oleh scripts/android-setup.mjs (lewat MainActivity.java). */
@CapacitorPlugin(name = "AvaraWidget")
public class AvaraWidgetPlugin extends Plugin {

    /* data.widgets = { ringkasan: {...}, kekayaan: {...}, anggaran: {...}, tujuan: {...},
       bulan: {...}, cepat: {...} }. Payload datar (JS lama) tetap diterima sebagai ringkasan. */
    @PluginMethod
    public void perbarui(PluginCall call) {
        Context c = getContext();
        JSONObject semua = call.getObject("widgets");

        if (semua == null) {
            semua = new JSONObject();
            try { semua.put("ringkasan", call.getData()); } catch (Exception ignored) { }
        }
        boolean ada = false;
        Iterator<String> it = semua.keys();
        while (it.hasNext()) {
            String jenis = it.next();
            String pref = AvaraWidgetProvider.prefFor(jenis);
            if (pref == null) continue;
            JSONObject isi = semua.optJSONObject(jenis);
            if (isi == null) continue;
            SharedPreferences.Editor e = AvaraWidgetProvider.prefs(c, pref).edit();
            e.clear();
            Iterator<String> kit = isi.keys();
            while (kit.hasNext()) {
                String k = kit.next();
                Object v = isi.opt(k);
                if (v == null || v == JSONObject.NULL) continue;
                if (v instanceof Boolean) e.putBoolean(k, (Boolean) v);
                else if (v instanceof Number) e.putInt(k, ((Number) v).intValue());
                else e.putString(k, teks(String.valueOf(v)));
            }
            e.apply();
            ada = true;
        }
        if (ada) AvaraWidgetProvider.segarkanSemua(c);
        call.resolve();
    }

    /* Kosongkan saat keluar akun: semua prefs dihapus dan widget kembali ke keadaan "Buka Avara". */
    @PluginMethod
    public void hapus(PluginCall call) {
        Context c = getContext();
        for (String nama : AvaraWidgetProvider.ALL_PREFS) {
            AvaraWidgetProvider.prefs(c, nama).edit().clear().apply();
        }
        AvaraWidgetProvider.segarkanSemua(c);
        call.resolve();
    }

    /* Minta dialog sistem untuk memasang salah satu widget (Android 8+). Peluncur lama tidak mendukung. */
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
            String jenis = call.getString("jenis", "ringkasan");
            ComponentName cn = new ComponentName(c, AvaraWidgetProvider.kelas(jenis));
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
