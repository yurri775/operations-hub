"""Adaptateur local de Docling pour le benchmark documentaire."""

import re
from collections.abc import Callable
from io import BytesIO

from app.modules.documents.text import MAX_PAGES, TextExtractionError


def build_reader(*, ocr: bool = True) -> Callable[[bytes], tuple[str, float | None]]:
    from docling.datamodel.accelerator_options import AcceleratorDevice, AcceleratorOptions
    from docling.datamodel.base_models import ConversionStatus, DocumentStream, InputFormat
    from docling.datamodel.pipeline_options import PdfPipelineOptions, RapidOcrOptions
    from docling.document_converter import DocumentConverter, PdfFormatOption

    options = PdfPipelineOptions(
        do_ocr=ocr,
        enable_remote_services=False,
        allow_external_plugins=False,
        accelerator_options=AcceleratorOptions(device=AcceleratorDevice.CPU, num_threads=2),
        ocr_options=RapidOcrOptions(backend="onnxruntime"),
    )
    converter = DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options)})
    converter.initialize_pipeline(InputFormat.PDF)

    def read(pdf: bytes) -> tuple[str, float | None]:
        try:
            result = converter.convert(
                DocumentStream(name="document.pdf", stream=BytesIO(pdf)), max_num_pages=MAX_PAGES
            )
        except Exception as exc:
            raise TextExtractionError(f"Conversion Docling impossible ({type(exc).__name__}).") from exc
        if result.status != ConversionStatus.SUCCESS:
            raise TextExtractionError(f"Conversion Docling incomplète ({result.status.value}).")
        # Conserver les lignes et les valeurs des tableaux tout en retirant les marqueurs de présentation.
        text = re.sub(r"(?m)^[ \t]*#{1,6}[ \t]+", "", result.document.export_to_markdown())
        text = text.replace("**", "")
        if not text.strip():
            raise TextExtractionError("Docling n’a retourné aucun texte.")
        return text, None

    return read
