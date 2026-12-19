package id.avara.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/* Ubin "Catat Avara" di panel pengaturan cepat. Mengetuknya membuka form Catat lewat tautan
   id.avara.app://catat (ditangani src/lib/view/catatLink.js). Bila HP terkunci, layar kunci HP
   dibuka dulu; PIN Avara tetap berlaku karena form terbuka di bawah layar kunci aplikasi. */
public class AvaraCatatTile extends TileService {
    @Override
    public void onStartListening() {
        Tile tile = getQsTile();
        if (tile == null) return;
        tile.setState(Tile.STATE_INACTIVE);
        tile.updateTile();
    }

    @Override
    public void onClick() {
        if (isLocked()) unlockAndRun(this::buka);
        else buka();
    }

    @SuppressWarnings("deprecation")
    private void buka() {
        /* `t` membuat tiap ketukan jadi tautan yang berbeda. */
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("id.avara.app://catat?jenis=keluar&t=" + System.currentTimeMillis()));
        intent.setClass(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(PendingIntent.getActivity(this, 0, intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        } else {
            startActivityAndCollapse(intent);
        }
    }
}
