package id.avara.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PermissionState;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;

/* Jembatan antara layar Pengaturan (JS) dan pendengar notifikasi. Dipasang oleh scripts/android-setup.mjs. */
@CapacitorPlugin(name = "AvaraNotif", permissions = {
        @Permission(alias = "notif", strings = { "android.permission.POST_NOTIFICATIONS" })
})
public class AvaraNotifPlugin extends Plugin {

    private boolean mulai(Intent i) {
        try {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean infoAplikasi() {
        return mulai(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + getContext().getPackageName())));
    }

    private JSObject hasil(String cara) {
        JSObject o = new JSObject();
        o.put("cara", cara);
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        String aktif = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        JSObject o = new JSObject();
        o.put("akses", aktif != null && aktif.contains(c.getPackageName()));
        o.put("terhubung", AvaraNotifPendengar.aktif != null);
        o.put("baterai", pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        o.put("catatCepat", AvaraCatatCepat.aktif(c));
        o.put("update", AvaraUpdate.aktif(c));
        o.put("izinNotif", NotificationManagerCompat.from(c).areNotificationsEnabled());
        o.put("xiaomi", "xiaomi".equalsIgnoreCase(Build.MANUFACTURER) || "redmi".equalsIgnoreCase(Build.MANUFACTURER)
                || "poco".equalsIgnoreCase(Build.MANUFACTURER));
        call.resolve(o);
    }

    @PluginMethod
    public void bukaAkses(PluginCall call) {
        call.resolve(hasil(mulai(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) ? "khusus" : "gagal"));
    }

    /* Mulai otomatis: layar khusus Xiaomi/HyperOS bila ada, selain itu info aplikasi. */
    @PluginMethod
    public void bukaMulaiOtomatis(PluginCall call) {
        Intent i = new Intent();
        i.setComponent(new ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"));
        if (mulai(i)) { call.resolve(hasil("khusus")); return; }
        call.resolve(hasil(infoAplikasi() ? "umum" : "gagal"));
    }

    /* Tanpa pembatasan baterai: dialog izin sistem; bila ditolak perangkat, daftar pengecualian baterai, lalu info aplikasi. */
    @PluginMethod
    public void bukaBaterai(PluginCall call) {
        String paket = getContext().getPackageName();
        if (mulai(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + paket)))) {
            call.resolve(hasil("khusus"));
            return;
        }
        if (mulai(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))) { call.resolve(hasil("daftar")); return; }
        call.resolve(hasil(infoAplikasi() ? "umum" : "gagal"));
    }

    /* Minta sistem menyambungkan pendengar (bila terputus) dan membaca notifikasi yang sudah ada di bilah. */
    @PluginMethod
    public void segarkan(PluginCall call) {
        AvaraNotifPendengar p = AvaraNotifPendengar.aktif;
        if (p != null) p.ambilYangAda();
        else if (Build.VERSION.SDK_INT >= 24) {
            try { NotificationListenerService.requestRebind(new ComponentName(getContext(), AvaraNotifPendengar.class)); }
            catch (Exception ignore) { }
        }
        call.resolve();
    }

    @PluginMethod
    public void ambil(PluginCall call) {
        try {
            JSObject o = new JSObject();
            o.put("items", new JSArray(AvaraNotifPendengar.ambil(getContext())));
            call.resolve(o);
        } catch (Exception e) {
            call.reject("Gagal membaca antrean");
        }
    }

    @PluginMethod
    public void selesai(PluginCall call) {
        try {
            JSONArray ids = call.getArray("ids");
            if (ids != null) AvaraNotifPendengar.selesai(getContext(), ids);
            AvaraCatatCepat.tampil(getContext(), null);
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal menandai selesai");
        }
    }

    /* Nyalakan/matikan notifikasi "Catat cepat". Android 13+ meminta izin notifikasi dulu. */
    @PluginMethod
    public void catatCepat(PluginCall call) {
        boolean aktif = Boolean.TRUE.equals(call.getBoolean("aktif", false));
        if (aktif && Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED) {
            requestPermissionForAlias("notif", call, "setelahIzinNotif");
            return;
        }
        terapkanCatatCepat(call, aktif);
    }

    @PermissionCallback
    private void setelahIzinNotif(PluginCall call) {
        boolean aktif = Boolean.TRUE.equals(call.getBoolean("aktif", false));
        if (getPermissionState("notif") == PermissionState.GRANTED) {
            terapkanCatatCepat(call, aktif);
            return;
        }
        JSObject o = new JSObject();
        o.put("aktif", false);
        o.put("ditolak", true);
        call.resolve(o);
    }

    private void terapkanCatatCepat(PluginCall call, boolean aktif) {
        AvaraCatatCepat.atur(getContext(), aktif);
        JSObject o = new JSObject();
        o.put("aktif", aktif);
        call.resolve(o);
    }

    /* Pengaturan notifikasi aplikasi ini (untuk izin yang sudah ditolak); bila tak ada, info aplikasi. */
    @PluginMethod
    public void bukaIzinNotif(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
        i.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        if (mulai(i)) { call.resolve(hasil("khusus")); return; }
        call.resolve(hasil(infoAplikasi() ? "umum" : "gagal"));
    }

    /* Satu izin notifikasi untuk semua fitur. Android 13+ menampilkan dialog izin sistem. */
    @PluginMethod
    public void mintaIzinNotif(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED) {
            requestPermissionForAlias("notif", call, "setelahIzinNotifSaja");
            return;
        }
        resolveIzin(call);
    }

    @PermissionCallback
    private void setelahIzinNotifSaja(PluginCall call) {
        resolveIzin(call);
    }

    private void resolveIzin(PluginCall call) {
        JSObject o = new JSObject();
        o.put("granted", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(o);
    }

    /* Saklar "Pembaruan aplikasi" di Pengaturan > Notifikasi. */
    @PluginMethod
    public void updateNotif(PluginCall call) {
        boolean aktif = Boolean.TRUE.equals(call.getBoolean("aktif", true));
        AvaraUpdate.atur(getContext(), aktif);
        JSObject o = new JSObject();
        o.put("aktif", aktif);
        call.resolve(o);
    }
}
