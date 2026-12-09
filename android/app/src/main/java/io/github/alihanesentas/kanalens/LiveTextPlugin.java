package io.github.alihanesentas.kanalens;

import android.Manifest;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.media.Image;
import android.os.SystemClock;
import android.util.Log;
import android.util.Size;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;
import androidx.annotation.OptIn;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ExperimentalGetImage;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.core.resolutionselector.AspectRatioStrategy;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.LifecycleOwner;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// The camera, read live by ML Kit. The picture is shown by Android itself, over the place the page keeps
// for it, as the WebView camera gives blurred, small pictures. The page decides which texts get a box.
@CapacitorPlugin(name = "LiveText", permissions = { @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }) })
public class LiveTextPlugin extends Plugin {

    // Time between two readings, so the phone is not kept busy.
    private static final long REST_MS = 350;
    private static final String TAG = "LiveText";

    private FrameLayout frame;
    private PreviewView preview;
    private ImageView still;
    private BoxesView boxes;
    private ProcessCameraProvider provider;
    private TextRecognizer recognizer;
    private ExecutorService worker;
    private volatile boolean reading;
    private long lastReading;
    // The upright size of the pictures being read, in their own pixels.
    private volatile int pictureWidth;
    private volatile int pictureHeight;

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraAnswered");
            return;
        }
        open(call);
    }

    @PermissionCallback
    private void cameraAnswered(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) open(call);
        else call.reject("The camera may not be used", "DENIED");
    }

    private void open(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (frame == null) build();
            place(call.getData());
            ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(getContext());
            future.addListener(() -> {
                try {
                    provider = future.get();
                    bind();
                    call.resolve();
                } catch (Exception error) {
                    Log.e(TAG, "Could not open the camera", error);
                    stopNow();
                    call.reject("Could not open the camera", error);
                }
            }, ContextCompat.getMainExecutor(getContext()));
        });
    }

    // Moves the picture over the place the page keeps for it, given in CSS pixels.
    @PluginMethod
    public void place(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (frame != null) place(call.getData());
            call.resolve();
        });
    }

    @PluginMethod
    public void mark(PluginCall call) {
        JSArray list = call.getArray("boxes", new JSArray());
        List<Rect> found = new ArrayList<>();
        try {
            for (int i = 0; i < list.length(); i++) {
                JSONObject box = list.getJSONObject(i);
                found.add(new Rect(box.getInt("left"), box.getInt("top"), box.getInt("right"), box.getInt("bottom")));
            }
        } catch (JSONException error) {
            call.reject("Boxes are not readable", error);
            return;
        }
        int width = pictureWidth;
        int height = pictureHeight;
        getActivity().runOnUiThread(() -> {
            if (boxes != null) boxes.show(found, width, height);
            call.resolve();
        });
    }

    // Keeps the last picture and its boxes on the screen, and stops reading.
    @PluginMethod
    public void pause(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            reading = false;
            if (preview != null) {
                Bitmap picture = preview.getBitmap();
                if (picture != null) {
                    still.setImageBitmap(picture);
                    still.setVisibility(View.VISIBLE);
                }
            }
            if (provider != null) provider.unbindAll();
            call.resolve();
        });
    }

    @PluginMethod
    public void resume(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (provider == null || frame == null) {
                call.reject("The camera is not open");
                return;
            }
            still.setVisibility(View.GONE);
            still.setImageDrawable(null);
            bind();
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopNow();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        stopNow();
        if (recognizer != null) recognizer.close();
        if (worker != null) worker.shutdown();
    }

    private void build() {
        preview = new PreviewView(getContext());
        preview.setScaleType(PreviewView.ScaleType.FILL_CENTER);
        // A TextureView, so that the picture can be kept when paused.
        preview.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
        still = new ImageView(getContext());
        still.setScaleType(ImageView.ScaleType.FIT_XY);
        still.setVisibility(View.GONE);
        boxes = new BoxesView(getContext(), (index) -> {
            JSObject tapped = new JSObject();
            tapped.put("index", index);
            notifyListeners("tap", tapped);
        });
        frame = new FrameLayout(getContext());
        // Rounded like the boxes of the page.
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(0xff000000);
        shape.setCornerRadius(8 * getContext().getResources().getDisplayMetrics().density);
        frame.setBackground(shape);
        frame.setClipToOutline(true);
        ViewGroup.LayoutParams fill = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        frame.addView(preview, fill);
        frame.addView(still, new FrameLayout.LayoutParams(fill));
        frame.addView(boxes, new FrameLayout.LayoutParams(fill));
        WebView page = getBridge().getWebView();
        ((ViewGroup) page.getParent()).addView(frame, new ViewGroup.LayoutParams(1, 1));
        if (recognizer == null) recognizer = TextRecognition.getClient(new JapaneseTextRecognizerOptions.Builder().build());
        if (worker == null) worker = Executors.newSingleThreadExecutor();
    }

    private void place(JSObject rect) {
        WebView page = getBridge().getWebView();
        double viewport = rect.optDouble("viewport", 0);
        // CSS pixels to the phone's pixels, as the page is drawn.
        double scale = viewport > 0 ? page.getWidth() / viewport : getContext().getResources().getDisplayMetrics().density;
        ViewGroup.LayoutParams size = frame.getLayoutParams();
        size.width = (int) Math.round(rect.optDouble("width", 0) * scale);
        size.height = (int) Math.round(rect.optDouble("height", 0) * scale);
        frame.setLayoutParams(size);
        frame.setX((float) (page.getX() + rect.optDouble("left", 0) * scale));
        frame.setY((float) (page.getY() + rect.optDouble("top", 0) * scale));
        frame.setVisibility(View.VISIBLE);
    }

    private void bind() {
        // Both use cases see the same 4:3 picture, so the boxes fall where the text is shown.
        ResolutionSelector shape = new ResolutionSelector.Builder()
            .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
            .build();
        // Large enough for small kana, small enough to read several times a second.
        ResolutionSelector reader = new ResolutionSelector.Builder()
            .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
            .setResolutionStrategy(new ResolutionStrategy(new Size(1600, 1200), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
            .build();
        Preview shown = new Preview.Builder().setResolutionSelector(shape).build();
        shown.setSurfaceProvider(preview.getSurfaceProvider());
        ImageAnalysis analysis = new ImageAnalysis.Builder()
            .setResolutionSelector(reader)
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .build();
        analysis.setAnalyzer(worker, this::read);
        provider.unbindAll();
        provider.bindToLifecycle((LifecycleOwner) getActivity(), CameraSelector.DEFAULT_BACK_CAMERA, shown, analysis);
        reading = true;
    }

    @OptIn(markerClass = ExperimentalGetImage.class)
    private void read(ImageProxy picture) {
        Image image = picture.getImage();
        long now = SystemClock.elapsedRealtime();
        if (!reading || image == null || now - lastReading < REST_MS) {
            picture.close();
            return;
        }
        lastReading = now;
        int rotation = picture.getImageInfo().getRotationDegrees();
        boolean turned = rotation % 180 != 0;
        int width = turned ? picture.getHeight() : picture.getWidth();
        int height = turned ? picture.getWidth() : picture.getHeight();
        recognizer
            .process(InputImage.fromMediaImage(image, rotation))
            .addOnSuccessListener((text) -> {
                if (!reading) return;
                pictureWidth = width;
                pictureHeight = height;
                send(text, width, height);
            })
            .addOnFailureListener((error) -> Log.w(TAG, "Reading failed", error))
            .addOnCompleteListener((done) -> picture.close());
    }

    // Hands the page the blocks of text that can be seen on the screen, top to bottom.
    private void send(Text text, int width, int height) {
        Rect seen = boxes != null ? boxes.visiblePart(width, height) : new Rect(0, 0, width, height);
        JSONArray blocks = new JSONArray();
        List<Text.TextBlock> found = new ArrayList<>(text.getTextBlocks());
        found.sort((a, b) -> top(a) - top(b));
        for (Text.TextBlock block : found) {
            Rect box = block.getBoundingBox();
            if (box == null || !seen.contains(box.centerX(), box.centerY())) continue;
            // The words too, so the page can box the Japanese of a sign without its English.
            JSONArray words = new JSONArray();
            for (Text.Line line : block.getLines()) {
                for (Text.Element element : line.getElements()) {
                    Rect place = element.getBoundingBox();
                    if (place != null) words.put(item(element.getText(), place));
                }
            }
            JSObject item = item(block.getText(), box);
            item.put("words", words);
            blocks.put(item);
        }
        JSObject reading = new JSObject();
        reading.put("width", width);
        reading.put("height", height);
        reading.put("blocks", blocks);
        notifyListeners("texts", reading);
    }

    private static JSObject item(String text, Rect box) {
        JSObject item = new JSObject();
        item.put("text", text);
        item.put("left", box.left);
        item.put("top", box.top);
        item.put("right", box.right);
        item.put("bottom", box.bottom);
        return item;
    }

    private static int top(Text.TextBlock block) {
        Rect box = block.getBoundingBox();
        return box == null ? 0 : box.top;
    }

    private void stopNow() {
        reading = false;
        if (provider != null) provider.unbindAll();
        if (frame != null) {
            ((ViewGroup) frame.getParent()).removeView(frame);
            frame = null;
            preview = null;
            still = null;
            boxes = null;
        }
    }
}
