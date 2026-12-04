export interface ChatMessage {
    id: number;
    auctionId: string;
    senderId: string;
    senderName: string;
    content: string;
    sentAt: string;
}

export interface SendMessageRequest {
    auctionId: string;
    content: string;
}
