package cn.zhanmai.mingpianjia;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;

@CapacitorPlugin(name = "CardOcr")
public class CardOcrPlugin extends Plugin {
    private TextRecognizer recognizer;

    private synchronized TextRecognizer getRecognizer() {
        if (recognizer == null) {
            recognizer = TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build());
        }
        return recognizer;
    }

    @PluginMethod
    public void recognizeText(PluginCall call) {
        String base64Image = call.getString("base64Image");
        if (base64Image == null || base64Image.trim().isEmpty()) {
            call.reject("缺少待识别的图片数据");
            return;
        }

        try {
            String cleaned = base64Image.trim();
            int commaIdx = cleaned.indexOf(',');
            if (commaIdx >= 0) {
                cleaned = cleaned.substring(commaIdx + 1);
            }
            byte[] bytes = Base64.decode(cleaned, Base64.DEFAULT);
            Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bitmap == null) {
                call.reject("无法解析名片图片");
                return;
            }

            InputImage image = InputImage.fromBitmap(bitmap, 0);
            getRecognizer()
                .process(image)
                .addOnSuccessListener(visionText -> {
                    JSObject result = new JSObject();
                    result.put("text", visionText.getText());
                    JSArray lines = new JSArray();
                    for (Text.TextBlock block : visionText.getTextBlocks()) {
                        for (Text.Line line : block.getLines()) {
                            String lineText = line.getText();
                            if (lineText != null && !lineText.trim().isEmpty()) {
                                lines.put(lineText.trim());
                            }
                        }
                    }
                    result.put("lines", lines);
                    call.resolve(result);
                })
                .addOnFailureListener(e -> call.reject("名片文字识别失败: " + e.getMessage(), e));
        } catch (Exception e) {
            call.reject("名片图片处理异常: " + e.getMessage(), e);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (recognizer != null) {
            recognizer.close();
            recognizer = null;
        }
        super.handleOnDestroy();
    }
}
