import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

export type PhotoCaptureSource = 'camera' | 'gallery';

export function isNativeMobile(): boolean {
  return Capacitor.isNativePlatform();
}

export function dataUrlToFile(dataUrl: string, filename = 'photo.jpg'): File {
  const [header, base64 = ''] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('无法读取图片内容'));
    reader.readAsDataURL(file);
  });
}

function pickWebFiles(source: PhotoCaptureSource, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (source === 'camera') {
      input.setAttribute('capture', 'environment');
    } else if (multiple) {
      input.multiple = true;
    }

    let settled = false;
    const finish = (files: File[]) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('focus', handleFocusBack);
      input.remove();
      resolve(files);
    };

    const handleFocusBack = () => {
      // Allow change event to fire first if user selected a photo
      setTimeout(() => {
        if (!settled) finish([]);
      }, 600);
    };

    input.onchange = () => {
      const list = input.files ? Array.from(input.files) : [];
      finish(list);
    };

    input.oncancel = () => finish([]);
    window.addEventListener('focus', handleFocusBack);

    input.style.position = 'fixed';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    input.click();
  });
}

export async function capturePhotoFiles(
  source: PhotoCaptureSource,
  options?: { multiple?: boolean }
): Promise<File[]> {
  if (isNativeMobile()) {
    try {
      const permissions = await Camera.checkPermissions();
      if (source === 'camera' && permissions.camera !== 'granted') {
        await Camera.requestPermissions({ permissions: ['camera'] });
      } else if (source === 'gallery' && permissions.photos !== 'granted') {
        await Camera.requestPermissions({ permissions: ['photos'] });
      }

      const photo = await Camera.getPhoto({
        source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
        resultType: CameraResultType.DataUrl,
        quality: 88,
        width: 1600,
        correctOrientation: true,
        allowEditing: false,
        saveToGallery: false,
        promptLabelHeader: '选择照片来源',
        promptLabelPhoto: '从相册选择',
        promptLabelPicture: '立即拍照',
        promptLabelCancel: '取消',
      });

      if (!photo.dataUrl) return [];
      const ext = photo.format || 'jpeg';
      const file = dataUrlToFile(photo.dataUrl, `card_${Date.now()}.${ext}`);
      return [file];
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.toLowerCase().includes('cancel') ||
        msg.toLowerCase().includes('no image picked') ||
        msg.includes('取消')
      ) {
        return [];
      }
      throw new Error(
        source === 'camera'
          ? '无法打开相机，请在手机系统设置中允许「展脉名片夹」使用相机权限。'
          : '无法打开手机相册，请检查相册访问权限。'
      );
    }
  }

  return pickWebFiles(source, Boolean(options?.multiple));
}
