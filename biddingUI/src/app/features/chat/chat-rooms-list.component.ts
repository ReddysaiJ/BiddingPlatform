import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ChatRoom } from '../../core/models/chatRoom.model';
import { ChatService } from '../../core/services/chat.service';
import { AuthService } from '../../core/auth/auth.service';

@Component({
    selector: 'app-chat-rooms-list',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './chat-rooms-list.component.html',
    styles: [`
        .room-row { cursor: pointer; transition: background 0.15s; }
        .room-row:hover { background: #f8f9fa; }
        .role-badge { font-size: 12px; padding: 4px 10px; border-radius: 20px; font-weight: 500; }
        .role-badge.seller { background: #e7f1ff; color: #0d6efd; }
        .role-badge.winner { background: #e6f7ee; color: #198754; }
        .price-badge { font-weight: 600; color: #495057; }
    `],
})
export class ChatRoomsListComponent implements OnInit {
    rooms: ChatRoom[] = [];
    loading = false;
    userId: string | null = null;

    constructor(
        private chatService: ChatService,
        private authService: AuthService,
        private router: Router,
        private cdr: ChangeDetectorRef,
    ) {}

    ngOnInit(): void {
        this.userId = this.authService.getUserId();
        this.loadRooms();
    }

    loadRooms(): void {
        this.loading = true;
        this.cdr.detectChanges();

        this.chatService.getMyRooms().subscribe({
            next: (rooms) => {
                this.rooms = rooms;
                this.loading = false;
                this.cdr.detectChanges();
            },
            error: () => {
                this.loading = false;
                this.cdr.detectChanges();
            },
        });
    }

    roleFor(room: ChatRoom): 'seller' | 'winner' {
        return room.sellerId === this.userId ? 'seller' : 'winner';
    }

    openRoom(room: ChatRoom): void {
        this.router.navigate(['/chat', room.auctionId]);
    }
}
