"""
Genera un modelo 3D (.glb) a partir de una imagen de referencia en pose A/T
usando Spaces gratuitos de Hugging Face (por defecto TencentARC/InstantMesh) vía gradio_client.

Uso:
  pip install gradio_client python-dotenv
  python scripts/generate_character.py --image assets/ref_mortal_man.jpg --output public/models/mortal_man_ai.glb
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


DEFAULT_SPACE = os.getenv("HF_3D_SPACE", "TencentARC/InstantMesh")
HF_TOKEN = os.getenv("HF_TOKEN") or None


def _extract_path(item):
    if isinstance(item, str):
        return item
    if isinstance(item, dict):
        return item.get("path") or item.get("url") or item.get("value")
    return None


def generate_glb(image_path: str, output_path: str, space_id: str = DEFAULT_SPACE) -> Path:
    src = Path(image_path)
    if not src.exists():
        raise FileNotFoundError(f"No se encontró la imagen de referencia: {src}")

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    print(f"Conectando a Space gratuito: {space_id} ...")
    client = Client(space_id, token=HF_TOKEN) if HF_TOKEN else Client(space_id)

    if "instantmesh" in space_id.lower():
        print("1/4 Validando imagen...")
        client.predict(input_image=handle_file(str(src)), api_name="/check_input_image")

        print("2/4 Quitando fondo...")
        processed = client.predict(
            input_image=handle_file(str(src)),
            do_remove_background=True,
            api_name="/preprocess",
        )
        proc_path = _extract_path(processed) or str(src)

        print("3/4 Generando vistas múltiples...")
        client.predict(
            input_image=handle_file(proc_path),
            sample_steps=75,
            sample_seed=42,
            api_name="/generate_mvs",
        )

        print("4/4 Reconstruyendo malla 3D (.glb)...")
        result = client.predict(api_name="/make3d")
    elif "trellis" in space_id.lower():
        result = client.predict(
            image=handle_file(str(src)),
            api_name="/image_to_3d",
        )
    else:
        result = client.predict(
            image=handle_file(str(src)),
            api_name="/generation_all",
        )

    glb_candidate = None
    if isinstance(result, (list, tuple)):
        for item in result:
            cand = _extract_path(item)
            if cand and str(cand).lower().endswith(".glb"):
                glb_candidate = cand
                break
    else:
        cand = _extract_path(result)
        if cand and str(cand).lower().endswith(".glb"):
            glb_candidate = cand

    if not glb_candidate or not Path(glb_candidate).exists():
        raise RuntimeError(f"El Space no devolvió un archivo .glb válido: {result}")

    shutil.copy2(glb_candidate, out)
    print(f"Modelo 3D guardado en: {out}")
    return out


def main():
    parser = argparse.ArgumentParser(description="Generar personaje 3D (.glb) con IA gratuita")
    parser.add_argument("--image", default="assets/ref_mortal_man.jpg", help="Imagen de referencia en pose A/T")
    parser.add_argument("--output", default="public/models/mortal_man_ai.glb", help="Ruta de salida del .glb")
    parser.add_argument("--space", default=DEFAULT_SPACE, help="Hugging Face Space ID")
    args = parser.parse_args()
    generate_glb(args.image, args.output, args.space)


if __name__ == "__main__":
    main()
