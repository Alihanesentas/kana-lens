package io.github.alihanesentas.kanalens;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.view.MotionEvent;
import android.view.View;
import java.util.ArrayList;
import java.util.List;

// The numbered boxes drawn over the camera picture, in the vermilion of the page.
// The picture fills the view and is cut at its edges, the way PreviewView's FILL_CENTER shows it.
@SuppressLint("ViewConstructor")
public class BoxesView extends View {

    public interface Tapped {
        void run(int index);
    }

    private static final int SEAL = 0xffd9604c;

    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint tag = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint number = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final float density;
    private final Tapped tapped;
    private List<RectF> shown = new ArrayList<>();

    public BoxesView(Context context, Tapped tapped) {
        super(context);
        this.tapped = tapped;
        density = context.getResources().getDisplayMetrics().density;
        line.setStyle(Paint.Style.STROKE);
        line.setStrokeWidth(2 * density);
        line.setColor(SEAL);
        tag.setColor(SEAL);
        number.setColor(0xffffffff);
        number.setTextSize(12 * density);
        number.setTypeface(Typeface.DEFAULT_BOLD);
        number.setTextAlign(Paint.Align.CENTER);
    }

    // How the picture is scaled and moved to fill the view.
    private float scale(int width, int height) {
        return Math.max(getWidth() / (float) width, getHeight() / (float) height);
    }

    // The part of the picture that is on the screen, in the picture's pixels.
    public Rect visiblePart(int width, int height) {
        if (getWidth() == 0 || getHeight() == 0) return new Rect(0, 0, width, height);
        float scale = scale(width, height);
        int seenWidth = Math.round(getWidth() / scale);
        int seenHeight = Math.round(getHeight() / scale);
        int left = (width - seenWidth) / 2;
        int top = (height - seenHeight) / 2;
        return new Rect(left, top, left + seenWidth, top + seenHeight);
    }

    public void show(List<Rect> boxes, int width, int height) {
        List<RectF> next = new ArrayList<>();
        if (width > 0 && height > 0) {
            float scale = scale(width, height);
            float dx = (getWidth() - width * scale) / 2;
            float dy = (getHeight() - height * scale) / 2;
            for (Rect box : boxes) {
                next.add(new RectF(box.left * scale + dx, box.top * scale + dy, box.right * scale + dx, box.bottom * scale + dy));
            }
        }
        shown = next;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float size = 20 * density;
        for (int i = 0; i < shown.size(); i++) {
            RectF box = shown.get(i);
            canvas.drawRoundRect(box, 3 * density, 3 * density, line);
            // The number sits on the top edge, or inside the box at the top of the picture.
            float top = box.top >= size ? box.top - size : box.top;
            canvas.drawRect(box.left, top, box.left + size, top + size, tag);
            float middle = top + size / 2 - (number.descent() + number.ascent()) / 2;
            canvas.drawText(String.valueOf(i + 1), box.left + size / 2, middle, number);
        }
    }

    @Override
    @SuppressLint("ClickableViewAccessibility")
    public boolean onTouchEvent(MotionEvent event) {
        if (event.getAction() == MotionEvent.ACTION_DOWN) return !shown.isEmpty();
        if (event.getAction() != MotionEvent.ACTION_UP) return false;
        // A little room around each box, as text boxes are thin.
        float room = 8 * density;
        for (int i = 0; i < shown.size(); i++) {
            RectF box = new RectF(shown.get(i));
            box.inset(-room, -room);
            if (box.contains(event.getX(), event.getY())) {
                tapped.run(i);
                return true;
            }
        }
        return false;
    }
}
