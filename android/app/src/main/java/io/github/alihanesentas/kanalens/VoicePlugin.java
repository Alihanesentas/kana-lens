package io.github.alihanesentas.kanalens;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtSession;
import android.content.pm.PackageManager;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.LongBuffer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.json.JSONArray;
import org.json.JSONException;

// Runs Kokoro, the app's Japanese voice, with the phone's own ONNX runtime on all of its cores.
// In the page it ran on one core and took seconds for a single word. The model is loaded as soon
// as the app starts, so the first word does not wait for it either.
@CapacitorPlugin(name = "Voice")
public class VoicePlugin extends Plugin {

    private static final String TAG = "Voice";
    private static final String MODEL = "public/voice/kokoro-uint8.onnx";
    private static final String STYLES = "public/voice/jf_gongitsune.bin";
    private static final int STYLE = 256;

    private static final class Model {
        final OrtEnvironment ort;
        final OrtSession session;
        final float[] styles;

        Model(OrtEnvironment ort, OrtSession session, float[] styles) {
            this.ort = ort;
            this.session = session;
            this.styles = styles;
        }
    }

    // One word at a time: the model uses all cores for each. Its threads, which the runtime makes
    // from this one, run a little below the rest of the app, so translating and the screen come
    // first while words are made ahead. Not at background priority: Android then keeps a thread on
    // the slow cores.
    private static final int PRIORITY = 5;
    private final ExecutorService worker = Executors.newSingleThreadExecutor((task) ->
        new Thread(() -> {
            android.os.Process.setThreadPriority(PRIORITY);
            task.run();
        }, "Voice"));
    private Future<Model> model;

    @Override
    public void load() {
        model = worker.submit(this::open);
    }

    private Model open() throws IOException, OrtException {
        long start = SystemClock.elapsedRealtime();
        OrtEnvironment ort = OrtEnvironment.getEnvironment();
        OrtSession.SessionOptions options = new OrtSession.SessionOptions();
        options.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
        OrtSession session = ort.createSession(unpacked(MODEL).getPath(), options);
        ByteBuffer bytes = ByteBuffer.wrap(read(STYLES)).order(ByteOrder.LITTLE_ENDIAN);
        float[] styles = new float[bytes.remaining() / 4];
        bytes.asFloatBuffer().get(styles);
        Log.i(TAG, "Loaded the voice in " + (SystemClock.elapsedRealtime() - start) + " ms");
        return new Model(ort, session, styles);
    }

    // The runtime reads the model from a file; the APK keeps it packed, so it is copied out once
    // for each installed version of the app.
    private File unpacked(String asset) throws IOException {
        File file = new File(getContext().getFilesDir(), new File(asset).getName());
        // The copies of models the app had before.
        File[] kept = getContext().getFilesDir().listFiles((dir, name) -> name.endsWith(".onnx") || name.endsWith(".onnx.version"));
        if (kept != null) for (File old : kept) if (!old.getName().startsWith(file.getName())) old.delete();
        File stamp = new File(file.getPath() + ".version");
        String version;
        try {
            version = String.valueOf(getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).lastUpdateTime);
        } catch (PackageManager.NameNotFoundException error) {
            throw new IOException(error);
        }
        if (file.exists() && stamp.exists() && version.equals(new String(all(new FileInputStream(stamp))))) return file;
        File part = new File(file.getPath() + ".part");
        try (InputStream in = getContext().getAssets().open(asset); OutputStream out = new FileOutputStream(part)) {
            byte[] buffer = new byte[1 << 16];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        }
        if (!part.renameTo(file)) throw new IOException("Could not keep " + file);
        try (OutputStream out = new FileOutputStream(stamp)) {
            out.write(version.getBytes());
        }
        return file;
    }

    private byte[] read(String asset) throws IOException {
        return all(getContext().getAssets().open(asset));
    }

    private static byte[] all(InputStream stream) throws IOException {
        try (InputStream in = stream; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[1 << 16];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toByteArray();
        }
    }

    // The word being made, so that it can be stopped.
    private static final class Making {
        final int id;
        final OrtSession.RunOptions options;

        Making(int id, OrtSession.RunOptions options) {
            this.id = id;
            this.options = options;
        }
    }

    private volatile Making making;
    // Words asked to stop that may not have started yet.
    private final Set<Integer> stopped = ConcurrentHashMap.newKeySet();

    @PluginMethod
    public void say(PluginCall call) {
        JSArray given = call.getArray("parts");
        Integer id = call.getInt("id");
        if (given == null || id == null) {
            call.reject("The parts to say and their id are needed");
            return;
        }
        worker.execute(() -> {
            try (OrtSession.RunOptions options = new OrtSession.RunOptions()) {
                making = new Making(id, options);
                if (stopped.contains(id)) throw new Stopped();
                long start = SystemClock.elapsedRealtime();
                float[] samples = say(model.get(), parts(given), options, () -> stopped.contains(id));
                JSObject result = new JSObject();
                result.put("samples", base64(samples));
                call.resolve(result);
                if (samples.length > 0) Log.d(TAG, "Said " + given.length() + " parts in " + (SystemClock.elapsedRealtime() - start) + " ms");
            } catch (Exception error) {
                if (stopped.contains(id)) {
                    call.reject("Stopped");
                } else {
                    Log.w(TAG, "Could not speak", error);
                    call.reject("The voice could not speak", error);
                }
            } finally {
                making = null;
                stopped.remove(id);
            }
        });
    }

    // Stops a word made ahead, as another was asked for.
    @PluginMethod
    public void stop(PluginCall call) {
        Integer id = call.getInt("id");
        if (id == null) {
            call.reject("The id of the word to stop is needed");
            return;
        }
        stopped.add(id);
        Making now = making;
        if (now != null && now.id == id) {
            try {
                now.options.setTerminate(true);
            } catch (OrtException error) {
                Log.w(TAG, "Could not stop the word", error);
            }
        }
        call.resolve();
    }

    private static final class Stopped extends Exception {}

    private interface Check {
        boolean stopped();
    }

    private static List<long[]> parts(JSONArray given) throws JSONException {
        List<long[]> parts = new ArrayList<>();
        for (int i = 0; i < given.length(); i++) {
            JSONArray numbers = given.getJSONArray(i);
            long[] ids = new long[numbers.length()];
            for (int j = 0; j < ids.length; j++) ids[j] = numbers.getLong(j);
            parts.add(ids);
        }
        return parts;
    }

    private static float[] say(Model model, List<long[]> parts, OrtSession.RunOptions options, Check check) throws OrtException, Stopped {
        List<float[]> said = new ArrayList<>();
        int length = 0;
        for (long[] ids : parts) {
            if (check.stopped()) throw new Stopped();
            // The voice has a style for each length of text.
            int at = Math.min(ids.length - 2, model.styles.length / STYLE - 1) * STYLE;
            float[] style = new float[STYLE];
            System.arraycopy(model.styles, at, style, 0, STYLE);
            Map<String, OnnxTensor> inputs = new HashMap<>();
            try (
                OnnxTensor input = OnnxTensor.createTensor(model.ort, LongBuffer.wrap(ids), new long[] { 1, ids.length });
                OnnxTensor styled = OnnxTensor.createTensor(model.ort, FloatBuffer.wrap(style), new long[] { 1, STYLE });
                OnnxTensor speed = OnnxTensor.createTensor(model.ort, FloatBuffer.wrap(new float[] { 1f }), new long[] { 1 })
            ) {
                inputs.put("input_ids", input);
                inputs.put("style", styled);
                inputs.put("speed", speed);
                try (OrtSession.Result result = model.session.run(inputs, options)) {
                    FloatBuffer wave = ((OnnxTensor) result.get("waveform").get()).getFloatBuffer();
                    float[] samples = new float[wave.remaining()];
                    wave.get(samples);
                    said.add(samples);
                    length += samples.length;
                }
            }
        }
        float[] all = new float[length];
        int at = 0;
        for (float[] samples : said) {
            System.arraycopy(samples, 0, all, at, samples.length);
            at += samples.length;
        }
        return all;
    }

    private static String base64(float[] samples) {
        ByteBuffer bytes = ByteBuffer.allocate(samples.length * 4).order(ByteOrder.LITTLE_ENDIAN);
        bytes.asFloatBuffer().put(samples);
        return Base64.encodeToString(bytes.array(), Base64.NO_WRAP);
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdownNow();
    }
}
