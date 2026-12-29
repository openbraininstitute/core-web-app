type FileIdentifier = string | string[];

export interface ToolResult {
  storage_id?: FileIdentifier;
  url_link?: FileIdentifier;
  image_link?: FileIdentifier;
}
