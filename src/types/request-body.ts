

export interface RequestFormField {
  name: string
  kind: 'text' | 'file' | 'json'
  required?: boolean
  multiple?: boolean
  value?: string
  files?: File[]
  description?: string
  contentType?: string
}

export interface RequestBody {
  isBinary?: boolean
  isMultipart?: boolean
  acceptedExt?: string
  content?: string | FileList | File[]
  formFields?: RequestFormField[]
  /**
   * The content is an example's OpenAPI 3.2 `serializedValue`: show and send it exactly as
   * written, without reformatting or sensitive-data masking.
   */
  isVerbatim?: boolean
}
