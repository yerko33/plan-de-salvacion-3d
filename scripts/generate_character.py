"""
Genera un modelo 3D (.glb) a partir de una imagen de referencia en pose A/T
usando Spaces gratuitos de Hugging Face (Hunyuan3D / Trellis) vía gradio_client.

Uso:
  pip install gradio_client python-dotenv
  python scripts/generate_character.py --image assets/ref_personaje.png --output public/models/personaje.glb
"""

import argparse
import os
import shutil
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

from gradio_client import Client, handle_file


DEFAULT_SPACE = os.getenv("HF_3D_SPACE", "tencent/Hunyuan3D-2")
HF_TOKEN = os.getenv("HF_TOKEN") or None


def generate_glb(image_path: str, output_path: str, space_id: str = DEFAULT_SPACE) -> Path:
    src = Path(image_path)
    if not src.exists():
        raise FileNotFoundError(f"No se encontró la imagen de referencia: {src}")

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    print(f"Conectando a Space gratuito: {space_id} ...")
    client = Client(space_id, hf_token=HF_TOKEN)

    if "trellis" in space_id.lower():
        result = client.predict(
            image=handle_file(str(src)),
            api_name="/image_to_3d",
        )
    else:
        # Hunyuan3D-2 (image-to-3d)
        result = client.predict(
            image=handle_file(str(src)),
            api_name="/generation_all",
        )

    glb_candidate = None
    if isinstance(result, (list, tuple)):
        for item in result:
            if isinstance(item, str) and item.lower().endswith(".glb"):
                glb_candidate = item
                break
            if isinstance(item, dict) and str(item.get("value", "")).lower().endswith(".glb"):
                glb_candidate = item["value"]
                break
    elif isinstance(result, str) and result.lower().endswith(".glb"):
        glb_candidate = result

    if not glb_candidate or not Path(glb_candidate).exists():
        raise RuntimeError(f"El Space no devolvió un archivo .glb válido: {result}")

    shutil.copy2(glb_candidate, out)
    print(f"Modelo 3D guardado en: {out}")
    return out


def main():
    parser = argparse.ArgumentParser(description="Generar personaje 3D (.glb) con IA gratuita")
    parser.add_argument("--image", default="assets/ref_personaje.png", help="Imagen de referencia en pose A/T")
    parser.add_argument("--output", default="public/models/personaje.glb", help="Ruta de salida del .glb")
    parser.add_argument("--space", default=DEFAULT_SPACE, help="Hugging Face Space ID")
    args = parser.parse_args()
    generate_glb(args.image, args.output, args.space)


if __name__ == "__main__":
    main()
