from PIL import Image, UnidentifiedImageError
from transformers import ViTImageProcessor, ViTForImageClassification
image_processor = ViTImageProcessor.from_pretrained('wambugu71/crop_leaf_diseases_vit')
model = ViTForImageClassification.from_pretrained(
    'wambugu1738/crop_leaf_diseases_vit',
    ignore_mismatched_sizes=True
)


def predicted_class(image_path, image_processor=image_processor):
    image = Image.open(image_path)
    inputs = image_processor(images=image, return_tensors="pt")
    outputs = model(**inputs)
    logits = outputs.logits
    predicted_class_idx = logits.argmax(-1).item()
    top_prediction =  model.config.id2label[predicted_class_idx]

    return top_prediction

if __name__ == "__main__":
    image_path = "sample_images/3d161dba-4b58-400f-81d1-b057e5428a07.JPG"
    result = predicted_class(image_path)
    print(result)
