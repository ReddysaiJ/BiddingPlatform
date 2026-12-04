import { AuthService } from './../auth/auth.service';
import { Client, IMessage } from '@stomp/stompjs';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { ChatRoom } from '../models/chatRoom.model';
import { PagedResponse } from '../models/pagedResponse.model';
import { ChatMessage, SendMessageRequest } from '../models/chatMessage.model';

@Injectable({
  providedIn: 'root',
})
export class ChatService {
    private api = `${environment.apiUrl}/api/chat`;
    private wsUrl = `${environment.wsUrl || 'ws://localhost:8080/ws'}/chat`;

    private client!: Client;
    private connected = false;

    constructor(private http: HttpClient, private authService: AuthService) {}

    getMyRooms(): Observable<ChatRoom[]> {
        return this.http.get<ChatRoom[]>(`${this.api}/rooms`);
    }

    getRoom(auctionId: string): Observable<ChatRoom> {
        return this.http.get<ChatRoom>(`${this.api}/rooms/${auctionId}`);
    }

    getHistory(auctionId: string, page = 1, size = 50): Observable<PagedResponse<ChatMessage>> {
        const params = new HttpParams().set('page', page).set('size', size);
        return this.http.get<PagedResponse<ChatMessage>>(
            `${this.api}/rooms/${auctionId}/messages`,
            { params },
        );
    }


    connect(onConnected?: () => void): void {
        if (this.client?.active) {
            if (this.connected && onConnected) onConnected();
            return;
        }

        this.client = new Client({
            brokerURL: this.wsUrl,
            connectHeaders: {
                Authorization: `Bearer ${this.authService.getAccessToken()}`,
            },

            reconnectDelay: 5000,
            heartbeatIncoming: 4000,
            heartbeatOutgoing: 4000,

            debug: () => {},
            onConnect: () => {
                this.connected = true;
                if (onConnected) onConnected();
            },

            onStompError: (frame) => {
                console.error('Chat STOMP error', frame);
            },

            onWebSocketClose: () => {
                this.connected = false;
            },
        });

        this.client.activate();
    }

    disconnect(): void {
        if (this.client) {
            this.client.deactivate();
        }
        this.connected = false;
    }

    watchRoom(auctionId: string): Observable<ChatMessage> {
        const subject = new Subject<ChatMessage>();
        this.client.subscribe(`/user/queue/chat/${auctionId}`, (message: IMessage) => {
            subject.next(JSON.parse(message.body));
        });
        return subject.asObservable();
    }

    sendMessage(auctionId: string, content: string): void {
        const request: SendMessageRequest = { auctionId, content };
        this.client.publish({
            destination: '/app/chat.send',
            body: JSON.stringify(request),
        });
    }
}
