from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage
from langchain_core.output_parsers import PydanticOutputParser
from disease_classifier import predicted_class
from dotenv import load_dotenv
from pydantic import BaseModel
import base64

load_dotenv()


class Output(BaseModel):
    Disease: str
    analysis: list[str]
    Pest: str
    Analysis: list[str]


model = ChatGoogleGenerativeAI(model="gemini-2.5-flash",temperature=0.1)


parser = PydanticOutputParser(pydantic_object=Output)

image_path = "sample_images/3d161dba-4b58-400f-81d1-b057e5428a07.JPG"
pest_path = "sample_images/jpg_0.jpg"


with open(pest_path, "rb") as f:
    image_bytes = f.read()
    image_b64 = base64.b64encode(image_bytes).decode("utf-8")

predicted_disease = predicted_class(image_path)

message = HumanMessage(
    content=[
        {
            "type": "text",
            "text": f"""
            The plant has this disease: {predicted_disease}.The analysis should be consist of two bullet points for disease and pest separately of 15 words each.The analysis should be only in hindi language but written using english letters, so the format should be like "maine khana khaya" here i have written in english but the language is hindi.
            Analyze the pest image and provide JSON output with this schema:
            {parser.get_format_instructions()}
            """
        },
        {
            "type": "image_url",
            "image_url": f"data:image/jpeg;base64,{image_b64}"
        }
    ]
)

chain = model | parser

result = chain.invoke([message])

print(result.Disease)
print(result.analysis[0])
print(result.analysis[1])
print(result.Pest)
print(result.Analysis[0])
print(result.Analysis[1])
