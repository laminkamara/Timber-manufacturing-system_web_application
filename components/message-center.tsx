"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { MessageSquare, Send, Paperclip, X, File, UserPlus, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { createBrowserClient } from "@/lib/supabase/client"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useToast } from "@/hooks/use-toast"
import { useAuth } from "@/contexts/auth-context"

interface MessageCenterProps {
  userId: string
  userName: string
}

interface Message {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  read: boolean
  created_at: string
  attachment_url?: string
  attachment_name?: string
}

interface User {
  id: string
  email: string
  first_name: string
  last_name: string
  role: string
}

export function MessageCenter({ userId, userName }: MessageCenterProps) {
  const supabase = createBrowserClient()
  const { toast } = useToast()
  const { user: currentUser } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [conversations, setConversations] = useState<{ user: User; lastMessage: Message }[]>([])
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [newMessage, setNewMessage] = useState("")
  const [unreadCount, setUnreadCount] = useState(0)
  const [attachedFiles, setAttachedFiles] = useState<File[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [allUsers, setAllUsers] = useState<User[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [newChatOpen, setNewChatOpen] = useState(false)

  const loadAllUsers = useCallback(async () => {
    try {
      let query = supabase
        .from("users")
        .select("*")
        .neq("id", userId)

      // If current user is a customer, only show admins
      if (currentUser?.role === "customer") {
        query = query.eq("role", "admin")
      }

      const { data, error } = await query

      if (error) throw error
      setAllUsers(data || [])
    } catch (error) {
      console.error("Error loading users:", error)
    }
  }, [userId, currentUser?.role, supabase])

  useEffect(() => {
    loadMessages()
    loadAllUsers()

    const subscription = supabase
      .channel('messages')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'messages',
          filter: `receiver_id=eq.${userId}`
        }, 
        () => {
          loadMessages()
        }
      )
      .subscribe()

    return () => {
      subscription.unsubscribe()
    }
  }, [userId, loadAllUsers])

  const loadMessages = async () => {
    try {
      const { data: messagesData, error: messagesError } = await supabase
        .from("messages")
        .select("*")
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order("created_at", { ascending: false })

      if (messagesError) throw messagesError

      const userMessages = messagesData || []
      setMessages(userMessages)

      const unread = userMessages.filter((m) => m.receiver_id === userId && !m.read).length
      setUnreadCount(unread)

      const { data: usersData, error: usersError } = await supabase.from("users").select("*")

      if (usersError) throw usersError

      const conversationMap = new Map<string, { user: User; lastMessage: Message }>()

      userMessages.forEach((msg) => {
        const otherUserId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id
        const otherUser = usersData?.find((u) => u.id === otherUserId)

        if (otherUser) {
          const existing = conversationMap.get(otherUserId)
          if (!existing || new Date(msg.created_at) > new Date(existing.lastMessage.created_at)) {
            conversationMap.set(otherUserId, { user: otherUser, lastMessage: msg })
          }
        }
      })

      const convs = Array.from(conversationMap.values()).sort(
        (a, b) => new Date(b.lastMessage.created_at).getTime() - new Date(a.lastMessage.created_at).getTime(),
      )
      setConversations(convs)
    } catch (error) {
      console.error("Error loading messages:", error)
    }
  }

  const handleSendMessage = async () => {
    if ((!newMessage.trim() && attachedFiles.length === 0) || !selectedUser) return

    try {
      setIsUploading(true)
      let attachmentUrl = ""
      let attachmentName = ""

      if (attachedFiles.length > 0) {
        const file = attachedFiles[0]
        const fileExt = file.name.split(".").pop()
        const fileName = `${userId}/${Date.now()}.${fileExt}`

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("message-attachments")
          .upload(fileName, file)

        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage
          .from("message-attachments")
          .getPublicUrl(fileName)

        attachmentUrl = urlData.publicUrl
        attachmentName = file.name
      }

      const { error } = await supabase.from("messages").insert({
        sender_id: userId,
        receiver_id: selectedUser.id,
        content: newMessage || "Sent an attachment",
        read: false,
        attachment_url: attachmentUrl || null,
        attachment_name: attachmentName || null,
      })

      if (error) throw error

      setNewMessage("")
      setAttachedFiles([])
      await loadMessages()
      
      toast({
        title: "Message sent",
        description: "Your message has been sent successfully.",
      })
    } catch (error) {
      console.error("Error sending message:", error)
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsUploading(false)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      setAttachedFiles(Array.from(files).slice(0, 1)) // Only allow 1 file
    }
  }

  const removeFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const startNewChat = (user: User) => {
    setSelectedUser(user)
    setNewChatOpen(false)
    setSearchQuery("")
  }

  const markMessagesAsRead = async (otherUserId: string) => {
    try {
      await supabase
        .from("messages")
        .update({ read: true })
        .eq("sender_id", otherUserId)
        .eq("receiver_id", userId)
        .eq("read", false)

      await loadMessages()
    } catch (error) {
      console.error("Error marking messages as read:", error)
    }
  }

  const getConversationMessages = (otherUserId: string) => {
    return messages
      .filter(
        (m) =>
          (m.sender_id === userId && m.receiver_id === otherUserId) ||
          (m.sender_id === otherUserId && m.receiver_id === userId),
      )
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <MessageSquare className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[95vw] h-[95vh] p-0 gap-0" aria-describedby="message-dialog-description">
        <DialogTitle className="sr-only">Messages</DialogTitle>
        <DialogDescription className="sr-only" id="message-dialog-description">
          {currentUser?.role === "customer" 
            ? "Chat with admins" 
            : "Chat with operators, customers, and admins"}
        </DialogDescription>
        <div className="flex h-full">
          {/* Left Sidebar - Conversations */}
          <div className="w-[420px] border-r border-border flex flex-col bg-background">
            {/* Sidebar Header */}
            <div className="px-6 py-5 border-b border-border">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold mb-1">Messages</h2>
                  <p className="text-sm text-muted-foreground">{conversations.length} conversation{conversations.length !== 1 ? 's' : ''}</p>
                </div>
                <Popover open={newChatOpen} onOpenChange={setNewChatOpen}>
                  <PopoverTrigger asChild>
                    <Button size="sm" className="gap-2">
                      <UserPlus className="h-4 w-4" />
                      New
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0" align="end">
                    <Command>
                      <CommandInput placeholder="Search users..." value={searchQuery} onValueChange={setSearchQuery} />
                      <CommandList>
                        <CommandEmpty>No users found.</CommandEmpty>
                        <CommandGroup>
                          {allUsers
                            .filter((user) => {
                              const fullName = `${user.first_name} ${user.last_name}`.toLowerCase()
                              return fullName.includes(searchQuery.toLowerCase()) || user.email.toLowerCase().includes(searchQuery.toLowerCase())
                            })
                            .map((user) => (
                              <CommandItem key={user.id} onSelect={() => startNewChat(user)}>
                                <Avatar className="h-8 w-8 mr-2">
                                  <AvatarFallback>
                                    {user.first_name[0]}{user.last_name[0]}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1">
                                  <p className="text-sm font-medium">{user.first_name} {user.last_name}</p>
                                  <p className="text-xs text-muted-foreground">{user.role}</p>
                                </div>
                              </CommandItem>
                            ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            
            {/* Conversations List */}
            <ScrollArea className="flex-1">
              {conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full p-10 text-center">
                  <MessageSquare className="h-16 w-16 text-muted-foreground/40 mb-4" />
                  <p className="text-base font-medium text-muted-foreground mb-1">No conversations yet</p>
                  <p className="text-sm text-muted-foreground">Click New button to start chatting</p>
                </div>
              ) : (
                <div className="p-3">
                  {conversations.map(({ user, lastMessage }) => {
                    const unreadInConv = messages.filter(
                      (m) => m.sender_id === user.id && m.receiver_id === userId && !m.read,
                    ).length

                    return (
                      <button
                        key={user.id}
                        onClick={() => {
                          setSelectedUser(user)
                          markMessagesAsRead(user.id)
                        }}
                        className={`w-full rounded-xl p-4 text-left transition-all mb-2 border-2 ${
                          selectedUser?.id === user.id 
                            ? "bg-primary/5 border-primary shadow-sm" 
                            : "bg-muted/30 border-transparent hover:bg-muted/50 hover:border-border"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <Avatar className="h-12 w-12 mt-1">
                            <AvatarFallback className="text-base font-bold bg-primary/10">
                              {user.first_name[0]}
                              {user.last_name[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <p className="font-bold text-base truncate">
                                {user.first_name} {user.last_name}
                              </p>
                              {unreadInConv > 0 && (
                                <Badge variant="destructive" className="h-5 min-w-[20px] rounded-full px-2 text-[10px] font-bold flex-shrink-0">
                                  {unreadInConv}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground/80 uppercase tracking-wide mb-1">{user.role}</p>
                            <p className="text-sm text-muted-foreground truncate">
                              {lastMessage.sender_id === userId ? "You: " : ""}
                              {lastMessage.content}
                            </p>
                            <p className="text-xs text-muted-foreground/60 mt-1">
                              {new Date(lastMessage.created_at).toLocaleString('en-US', { 
                                month: 'short', 
                                day: 'numeric', 
                                hour: 'numeric', 
                                minute: '2-digit' 
                              })}
                            </p>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </ScrollArea>
          </div>

          {/* Right Panel - Chat Area */}
          <div className="flex flex-1 flex-col bg-background" style={{ height: '100%' }}>
            {selectedUser ? (
              <div className="flex flex-col h-full">
                {/* Chat Header */}
                <div className="flex items-center gap-4 px-8 py-5 border-b-2 border-border bg-background">
                  <Avatar className="h-16 w-16 border-2 border-primary/20">
                    <AvatarFallback className="text-lg font-bold bg-primary/10">
                      {selectedUser.first_name[0]}
                      {selectedUser.last_name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="font-bold text-2xl mb-1">
                      {selectedUser.first_name} {selectedUser.last_name}
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-green-500"></div>
                      <p className="text-sm text-muted-foreground capitalize">{selectedUser.role} • Active now</p>
                    </div>
                  </div>
                </div>

                {/* Messages Area - Scrollable */}
                <div 
                  className="flex-1 overflow-y-auto px-8 py-6" 
                  style={{ 
                    maxHeight: 'calc(95vh - 300px)',
                    overflowY: 'auto',
                    background: 'linear-gradient(to bottom, #f8f9fa 0%, #ffffff 100%)'
                  }}
                >
                  <div className="space-y-5 pb-4">
                    {getConversationMessages(selectedUser.id).map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.sender_id === userId ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[75%] rounded-2xl px-5 py-4 shadow-lg ${
                            msg.sender_id === userId 
                              ? "bg-primary text-primary-foreground rounded-br-sm" 
                              : "bg-white border-2 border-border rounded-bl-sm"
                          }`}
                        >
                          <p className="text-[15px] leading-relaxed">{msg.content}</p>
                          {msg.attachment_url && (
                            <a
                              href={msg.attachment_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`mt-3 flex items-center gap-3 rounded-lg p-3 text-sm border transition-colors ${
                                msg.sender_id === userId 
                                  ? "bg-primary-foreground/10 border-primary-foreground/20 hover:bg-primary-foreground/20" 
                                  : "bg-muted border-border hover:bg-muted/80"
                              }`}
                            >
                              <File className="h-4 w-4" />
                              <span className="font-medium truncate">{msg.attachment_name || "Attachment"}</span>
                            </a>
                          )}
                          <p
                            className={`mt-2 text-xs ${
                              msg.sender_id === userId ? "text-primary-foreground/60" : "text-muted-foreground/70"
                            }`}
                          >
                            {new Date(msg.created_at).toLocaleString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Input Area */}
                <div className="px-8 py-5 border-t-2 border-border bg-background">
                  {attachedFiles.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {attachedFiles.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-3 rounded-lg bg-muted/80 px-4 py-3 text-sm border border-border"
                        >
                          <File className="h-4 w-4 text-muted-foreground" />
                          <span className="max-w-[250px] truncate text-sm font-medium">{file.name}</span>
                          <button
                            onClick={() => removeFile(index)}
                            className="ml-2 hover:text-destructive transition-colors"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-3 bg-muted/30 rounded-2xl p-2 border-2 border-border focus-within:border-primary transition-colors">
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFileSelect}
                      className="hidden"
                      accept="image/*,.pdf,.doc,.docx,.txt"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading || attachedFiles.length >= 1}
                      className="h-11 w-11 rounded-full hover:bg-primary/10 flex-shrink-0"
                    >
                      <Paperclip className="h-5 w-5" />
                    </Button>
                    <Input
                      placeholder="Type your message here..."
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && !isUploading && handleSendMessage()}
                      className="bg-transparent border-0 h-11 text-base focus-visible:ring-0 px-2"
                      disabled={isUploading}
                    />
                    <Button 
                      onClick={handleSendMessage} 
                      size="icon" 
                      disabled={isUploading || (!newMessage.trim() && attachedFiles.length === 0)}
                      className="h-11 w-11 rounded-full flex-shrink-0"
                    >
                      <Send className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col h-full items-center justify-center text-muted-foreground p-12">
                <MessageSquare className="h-20 w-20 text-muted-foreground/30 mb-6" />
                <p className="text-xl font-semibold mb-2">No conversation selected</p>
                <p className="text-base text-muted-foreground/70">Choose a conversation from the left or start a new chat</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}