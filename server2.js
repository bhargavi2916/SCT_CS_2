import express from "express";
import multer from "multer";
import cors from "cors";
import sharp from "sharp";

const app = express();
const upload = multer();

app.use(cors());

// ---------- Pixel Operations ----------
async function processImage(buffer, operation, mode, key) {
  const image = sharp(buffer);
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });

  let pixels = new Uint8ClampedArray(data); // RGB pixels

  for (let i = 0; i < pixels.length; i += info.channels) {
    let r = pixels[i];
    let g = pixels[i + 1];
    let b = pixels[i + 2];

    if (operation === "swap") {
      [r, b] = [b, r]; // swap red and blue
    }
    else if (operation === "add") {
      if (mode === "encrypt") {
        r = (r + key) % 256;
        g = (g + key) % 256;
        b = (b + key) % 256;
      } else {
        r = (r - key + 256) % 256;
        g = (g - key + 256) % 256;
        b = (b - key + 256) % 256;
      }
    }
    else if (operation === "xor") {
      r = r ^ key;
      g = g ^ key;
      b = b ^ key;
    }
    else if (operation === "invert") {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }

    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
  }

  return sharp(pixels, {
    raw: { width: info.width, height: info.height, channels: info.channels }
  }).png().toBuffer();
}

// ---------- Routes ----------
app.post("/process", upload.single("file"), async (req, res) => {
  try {
    const { operation, mode, key } = req.body;
    const buffer = req.file.buffer;
    const result = await processImage(
      buffer,
      operation,
      mode,
      key ? parseInt(key) : 0
    );

    res.set("Content-Type", "image/png");
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Processing failed" });
  }
});

app.listen(8000, () => {
  console.log("🚀 Server running on http://localhost:8000");
});