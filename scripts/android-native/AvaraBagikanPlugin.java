package id.avara.app;

import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/* Menu Bagikan Android: gambar, PDF, CSV, dan Excel yang dibagikan ke Avara disalin ke cache aplikasi, lalu dibaca impor statement
   (src/lib/view/bagikanMasuk.js). Manifest dan pendaftaran dipasang scripts/android-setup.mjs. */
@CapacitorPlugin(name = "AvaraBagikan")
public class AvaraBagikanPlugin extends Plugin {
    /* Di atas batas 10 screenshot (MAX_GAMBAR), supaya kelebihan gambar ditolak impor dengan pesan, bukan dipotong. */
    private static final int MAKS = 20;
    /* Sama dengan MAX_BERKAS di src/lib/impor/berkas.js. */
    private static final long MAKS_BYTE = 25L * 1024 * 1024;
    private static final String XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private static final String DIBACA = "avara_dibaca";
    private final List<Uri> menunggu = new ArrayList<>();
    private int lewat = 0;

    @Override
    public void load() {
        if (getActivity() != null) tampung(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (tampung(intent)) notifyListeners("bagikan", new JSObject(), true);
    }

    @SuppressWarnings("deprecation")
    private synchronized boolean tampung(Intent intent) {
        if (intent == null || intent.getBooleanExtra(DIBACA, false)) return false;
        /* Dibuka lagi dari daftar aplikasi terbaru: kiriman lama tidak diproses ulang. */
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return false;
        List<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uris.add(u);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
            ArrayList<Uri> list = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (list != null) uris.addAll(list);
        } else {
            return false;
        }
        intent.putExtra(DIBACA, true);
        menunggu.clear();
        lewat = 0;
        String sendiri = getContext().getPackageName();
        for (Uri u : uris) {
            if (menunggu.size() >= MAKS) { lewat++; continue; }
            /* Hanya content:// milik aplikasi lain: aplikasi jahat tidak boleh menyuruh Avara membaca berkasnya sendiri. */
            if (u == null || !ContentResolver.SCHEME_CONTENT.equals(u.getScheme())) continue;
            String pemilik = u.getAuthority();
            if (pemilik == null || pemilik.startsWith(sendiri)) continue;
            menunggu.add(u);
        }
        return !menunggu.isEmpty();
    }

    /* { berkas: [{ path, name, type }], gagal: n }. Kiriman hanya bisa diambil sekali. */
    @PluginMethod
    public void ambil(PluginCall call) {
        List<Uri> uris;
        int gagal;
        synchronized (this) {
            uris = new ArrayList<>(menunggu);
            menunggu.clear();
            gagal = lewat;
            lewat = 0;
        }
        JSArray berkas = new JSArray();
        if (!uris.isEmpty()) {
            File folder = new File(getContext().getCacheDir(), "bagikan");
            File[] lama = folder.listFiles();
            if (lama != null) for (File f : lama) f.delete();
            folder.mkdirs();
            ContentResolver cr = getContext().getContentResolver();
            for (int i = 0; i < uris.size(); i++) {
                Uri u = uris.get(i);
                File tujuan = new File(folder, System.currentTimeMillis() + "-" + i);
                try {
                    String nama = nama(cr, u, i);
                    String[] jenis = jenis(nama, cr.getType(u));
                    if (jenis == null) throw new IllegalArgumentException("jenis berkas tidak didukung");
                    /* Impor mengenali berkas dari akhiran nama; penyedia tertentu memberi nama tanpa akhiran. */
                    if (jenis[1] != null && !nama.toLowerCase(Locale.ROOT).endsWith(jenis[1])) nama += jenis[1];
                    try (InputStream in = cr.openInputStream(u); OutputStream out = new FileOutputStream(tujuan)) {
                        byte[] buf = new byte[64 * 1024];
                        long total = 0;
                        for (int n; (n = in.read(buf)) > 0; ) {
                            total += n;
                            if (total > MAKS_BYTE) throw new IllegalStateException("terlalu besar");
                            out.write(buf, 0, n);
                        }
                    }
                    JSObject o = new JSObject();
                    o.put("path", tujuan.getAbsolutePath());
                    o.put("name", nama);
                    o.put("type", jenis[0]);
                    berkas.put(o);
                } catch (Exception e) {
                    tujuan.delete();
                    gagal++;
                }
            }
        }
        JSObject hasil = new JSObject();
        hasil.put("berkas", berkas);
        hasil.put("gagal", gagal);
        call.resolve(hasil);
    }

    /* { tipe, akhiran } menurut nama lalu tipe MIME (tipe CSV berbeda-beda antar aplikasi); null = ditolak. */
    private static String[] jenis(String nama, String mime) {
        String n = nama.toLowerCase(Locale.ROOT);
        String m = mime == null ? "" : mime.toLowerCase(Locale.ROOT);
        if (m.startsWith("image/")) return new String[] { m, null };
        if (n.endsWith(".pdf") || m.equals("application/pdf")) return new String[] { "application/pdf", ".pdf" };
        if (n.endsWith(".xlsx") || m.equals(XLSX)) return new String[] { XLSX, ".xlsx" };
        if (n.endsWith(".xlsm")) return new String[] { "application/vnd.ms-excel.sheet.macroEnabled.12", ".xlsm" };
        if (n.endsWith(".csv") || m.contains("csv") || m.contains("comma-separated")) return new String[] { "text/csv", ".csv" };
        /* Excel lama diteruskan supaya impor menampilkan cara menyimpannya ulang sebagai .xlsx. */
        if (n.endsWith(".xls") || m.equals("application/vnd.ms-excel")) return new String[] { "application/vnd.ms-excel", ".xls" };
        return null;
    }

    private static String nama(ContentResolver cr, Uri u, int i) {
        try (Cursor c = cr.query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception e) { /* penyedia tanpa nama berkas */ }
        return "berkas-" + (i + 1);
    }
}
