package id.avara.uji;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class MainActivity extends Activity {
    private TextView hasil;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout kolom = new LinearLayout(this);
        kolom.setOrientation(LinearLayout.VERTICAL);
        kolom.setPadding(40, 160, 40, 40);
        boolean notif = getPackageName().endsWith(".notif");
        if (notif) {
            Button izin = new Button(this);
            izin.setText("Buka izin akses notifikasi");
            izin.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
            kolom.addView(izin);
        }
        hasil = new TextView(this);
        hasil.setTextIsSelectable(true);
        kolom.addView(hasil);
        ScrollView gulir = new ScrollView(this);
        gulir.addView(kolom);
        setContentView(gulir);
    }

    @Override
    protected void onResume() {
        super.onResume();
        String log = getSharedPreferences("uji", MODE_PRIVATE).getString("log", "");
        hasil.setText(!getPackageName().endsWith(".notif") ? "APK kontrol terpasang."
                : log.isEmpty() ? "Belum ada notifikasi tertangkap. Kembali ke sini setelah ada transaksi." : log);
    }
}
