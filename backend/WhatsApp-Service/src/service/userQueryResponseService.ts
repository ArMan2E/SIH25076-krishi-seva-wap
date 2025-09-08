/**
    FIRST CHECK THE TYPE OF message: 
    if location: use a weather api service
    if media with caption: use a multimodal model
    if pdf with caption: parse then response
    for now type is "text"
    embedding the user query through jina ai, or on premise open source embedders model

    do a mongodb vector search and retrive top_k

    build context using the top_k results

    send it to groq for proper messaging 

    parse the response

    send to whatsapp /message post req to user PHONE NUMBEr {here from keyword
    the trigger response from mongodb}
*/

export const userQueryResponseManager = (mongoDocument: any) => {
    const userMessageType = mongoDocument.type
};

const embedUserQuery = (textQuery) => {};

const retriveSimilarTopKEmbedding = () => {};

const build_context = () => {};

const ask_groq = () => {
  const systemPrompt = "";
  //const userPrompt = `${} ${}`;
};

const parse_groq_response = () => {};

const send_user_response = () => {};
