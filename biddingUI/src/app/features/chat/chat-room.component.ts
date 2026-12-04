import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ChatService } from '../../core/services/chat.service';
import { AuthService } from '../../core/auth/auth.service';
import { ChatMessage } from '../../core/models/chatMessage.model';
import { ChatRoom } from '../../core/models/chatRoom.model';

@Component({
    selector: 'app-chat-room',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './chat-room.component.html',
    styles: [`
        .chat-window {
            height: 60vh;
            overflow-y: auto;
            background: #f8f9fa;
            border-radius: 12px;
            padding: 1rem;
        }
        .bubble {
            max-width: 70%;
            padding: 8px 14px;
            border-radius: 16px;
            margin-bottom: 10px;
            word-wrap: break-word;
        }
        .bubble.mine {
            background: #667eea;
            color: #fff;
            margin-left: auto;
            border-bottom-right-radius: 4px;
        }
        .bubble.theirs {
            background: #fff;
            border: 1px solid #e9ecef;
            margin-right: auto;
            border-bottom-left-radius: 4px;
        }
        .sender-name { font-size: 11px; opacity: 0.7; margin-bottom: 2px; }
        .sent-at { font-size: 10px; opacity: 0.6; margin-top: 2px; }
        .connection-dot {
            width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 6px;
        }
        .connection-dot.online { background: #198754; }
        .connection-dot.offline { background: #adb5bd; }
    `],
})
export class ChatRoomComponent implements OnInit, OnDestroy {
    @ViewChild('scrollAnchor') scrollAnchor?: ElementRef<HTMLDivElement>;

    auctionId = '';
    room?: ChatRoom;
    messages: ChatMessage[] = [];
    draft = '';
    loading = false;
    connected = false;
    userId: string | null = null;

    private destroy$ = new Subject<void>();

    constructor(
        private chatService: ChatService,
        private authService: AuthService,
        private route: ActivatedRoute,
        private router: Router,
        private cdr: ChangeDetectorRef,
    ) {}

    ngOnInit(): void {
        this.auctionId = this.route.snapshot.paramMap.get('auctionId')!;
        this.userId = this.authService.getUserId();

        this.loading = true;
        this.cdr.detectChanges();

        this.chatService.getRoom(this.auctionId).subscribe({
            next: (room) => {
                this.room = room;
                this.loadHistory();
            },
            error: () => {
                this.loading = false;
                this.cdr.detectChanges();
            },
        });

        this.chatService.connect(() => {
            this.connected = true;
            this.cdr.detectChanges();

            this.chatService
                .watchRoom(this.auctionId)
                .pipe(takeUntil(this.destroy$))
                .subscribe((message) => {
                    this.messages.push(message);
                    this.cdr.detectChanges();
                    this.scrollToBottom();
                });
        });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        this.chatService.disconnect();
    }

    loadHistory(): void {
        this.chatService.getHistory(this.auctionId, 1, 50).subscribe({
            next: (page) => {
                this.messages = page.data;
                this.loading = false;
                this.cdr.detectChanges();
                this.scrollToBottom();
            },
            error: () => {
                this.loading = false;
                this.cdr.detectChanges();
            },
        });
    }

    send(): void {
        const content = this.draft.trim();
        if (!content) return;

        this.chatService.sendMessage(this.auctionId, content);
        this.draft = '';
    }

    isMine(message: ChatMessage): boolean {
        return message.senderId === this.userId;
    }

    goBack(): void {
        this.router.navigate(['/chat']);
    }

    private scrollToBottom(): void {
        setTimeout(() => {
            this.scrollAnchor?.nativeElement.scrollIntoView({ behavior: 'smooth' });
        });
    }
}
