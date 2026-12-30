package id.avara.app;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        /* Plugin lokal harus didaftarkan sebelum super.onCreate. */
        registerPlugin(AvaraNotifPlugin.class);
        registerPlugin(AvaraBioPlugin.class);
        registerPlugin(AvaraTemaPlugin.class);
        registerPlugin(AvaraSuaraPlugin.class);
        registerPlugin(AvaraBagikanPlugin.class);
        registerPlugin(AvaraWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        /* Pemeriksaan pembaruan APK di latar belakang (WorkManager, sekali sehari). */
        AvaraUpdate.pastikan(this);
        /* Latar jendela dan WebView langsung berwarna tema (tersimpan dari pembukaan sebelumnya), sebelum frame
           pertama, supaya layar buka tidak hitam selama halaman dimuat. */
        WebView web = getBridge() != null ? getBridge().getWebView() : null;
        AvaraTemaPlugin.terapkan(this, web, AvaraTemaPlugin.tersimpan(this));
        /* Scrollbar halaman utama digambar Android, bukan CSS, jadi dimatikan di WebView-nya. */
        if (web != null) {
            web.setVerticalScrollBarEnabled(false);
            web.setHorizontalScrollBarEnabled(false);
        }
    }
}
