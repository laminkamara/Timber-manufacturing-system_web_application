"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { createBrowserClient } from "@/lib/supabase/client"
import { Send, MessageSquare, Search, User } from "lucide-react"

interface Message {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  read: boolean
  created_at: string
  sender?: {
    id: string
    full_name: string
    email: string
    role: string
  }
  receiver?: {
    id: string
    full_name: string
    email: string
    role: string
  }
}

interface UserOption {
  id: string
  full_name: string
  email: string
  role: string
}

export function MessagesTab() {
  const supabase = createBrowserClient()
  const [messages, setMessages] = useState<Message[]>([])
  const [users, setUsers] = useState<UserOption[]>([])
  const [currentUserId, setCurrentUserId] = useState<string>("")
  const [isLoading, setIsLoading] = useState(true)
  const [sendDialog, setSendDialog] = useState(false)
  const [replyDialog, setReplyDialog] = useState(false)
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedUsers, setSelectedUsers] = useState<string[]>([])
  const [messageContent, setMessageContent] = useState("")
  const [replyContent, setReplyContent] = useState("")

  useEffect(() => {
    loadCurrentUser()
    loadUsers()
    loadMessages()
    setupRealTimeSubscription()
  }, [])

  const setupRealTimeSubscription = () => {
    const channel = supabase
      .channel("messages_tab_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        loadMessages()
      })
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }

  const loadCurrentUser = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        setCurrentUserId(user.id)
      }
    } catch (error) {
      console.error("Error loading current user:", error)
    }
  }

  const loadUsers = async () => {
    try {
      const { data, error } = await supabase.from("users").select("id, full_name, email, role").order("full_name")

      if (error) throw error
      setUsers(data || [])
    } catch (error) {
      console.error("Error loading users:", error)
    }
  }

  const loadMessages = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      // Load messages where user is sender or receiver
      const { data, error } = await supabase
        .from("messages")
        .select(
          `
          *,
          sender:users!messages_sender_id_fkey(id, full_name, email, role),
          receiver:users!messages_receiver_id_fkey(id, full_name, email, role)
        `
        )
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order("created_at", { ascending: false })

      if (error) throw error
      setMessages((data || []) as Message[])
    } catch (error) {
      console.error("Error loading messages:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSendMessage = async () => {
    if (!messageContent.trim() || selectedUsers.length === 0) {
      alert("Please select users and enter a message")
      return
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      // Send message to each selected user
      const messagePromises = selectedUsers.map((receiverId) =>
        supabase.from("messages").insert({
          sender_id: user.id,
          receiver_id: receiverId,
          content: messageContent,
          read: false,
        })
      )

      // Create notifications for each recipient
      const notificationPromises = selectedUsers.map((receiverId) =>
        supabase.from("notifications").insert({
          user_id: receiverId,
          title: "New Message",
          message: `You have a new message from Admin`,
          type: "info",
          read: false,
        })
      )

      await Promise.all([...messagePromises, ...notificationPromises])

      setSendDialog(false)
      setSelectedUsers([])
      setMessageContent("")
      setSearchTerm("")
      loadMessages()
    } catch (error) {
      console.error("Error sending message:", error)
      alert("Failed to send message")
    }
  }

  const handleReply = async () => {
    if (!replyContent.trim() || !replyToMessage) {
      alert("Please enter a reply message")
      return
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const receiverId = replyToMessage.sender_id === user.id ? replyToMessage.receiver_id : replyToMessage.sender_id

      // Send reply
      await supabase.from("messages").insert({
        sender_id: user.id,
        receiver_id: receiverId,
        content: replyContent,
        read: false,
        job_id: replyToMessage.job_id || null,
      })

      // Mark original message as read
      await supabase.from("messages").update({ read: true }).eq("id", replyToMessage.id)

      // Create notification
      await supabase.from("notifications").insert({
        user_id: receiverId,
        title: "New Message",
        message: `You have a new message from Admin`,
        type: "info",
        read: false,
      })

      setReplyDialog(false)
      setReplyToMessage(null)
      setReplyContent("")
      loadMessages()
    } catch (error) {
      console.error("Error replying to message:", error)
      alert("Failed to send reply")
    }
  }

  const handleOpenReply = (message: Message) => {
    setReplyToMessage(message)
    setReplyDialog(true)
  }

  const handleToggleUser = (userId: string) => {
    setSelectedUsers((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]))
  }

  const handleSelectAll = () => {
    const filteredUserIds = filteredUsers.map((u) => u.id)
    setSelectedUsers(filteredUserIds)
  }

  const handleDeselectAll = () => {
    setSelectedUsers([])
  }

  const filteredUsers = users.filter(
    (u) =>
      u.id !== currentUserId &&
      (u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.role?.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <MessageSquare className="h-12 w-12 animate-pulse text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Messages</h1>
          <p className="text-muted-foreground">Send and view messages to users</p>
        </div>
        <Button onClick={() => setSendDialog(true)}>
          <Send className="h-4 w-4 mr-2" />
          New Message
        </Button>
      </div>

      {/* Messages List */}
      <Card>
        <CardHeader>
          <CardTitle>All Messages</CardTitle>
          <CardDescription>Messages sent and received</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[600px]">
            <div className="space-y-3">
              {messages.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No messages found</p>
                  <p className="text-sm text-muted-foreground mt-1">Send your first message to get started</p>
                </div>
              ) : (
                messages.map((message) => {
                  const isSent = message.sender_id === currentUserId
                  const otherUser = isSent ? message.receiver : message.sender

                  return (
                    <Card key={message.id} className={!message.read && !isSent ? "border-primary" : ""}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <User className="h-5 w-5 text-primary" />
                          </div>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <p className="font-medium">
                                  {isSent ? "To: " : "From: "}
                                  {otherUser?.full_name || "Unknown"}
                                </p>
                                <Badge variant={otherUser?.role === "operator" ? "default" : "secondary"}>
                                  {otherUser?.role}
                                </Badge>
                                {!message.read && !isSent && (
                                  <Badge variant="destructive" className="text-xs">
                                    New
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {new Date(message.created_at).toLocaleDateString()} at{" "}
                                {new Date(message.created_at).toLocaleTimeString()}
                              </p>
                            </div>
                            <p className="text-sm text-muted-foreground">{otherUser?.email}</p>
                            <Separator className="my-2" />
                            <p className="text-sm">{message.content}</p>
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant={isSent ? "outline" : "default"}>{isSent ? "Sent" : "Received"}</Badge>
                              {!isSent && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenReply(message)}
                                  className="ml-auto"
                                >
                                  <Send className="h-3 w-3 mr-1" />
                                  Reply
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Send Message Dialog */}
      <Dialog open={sendDialog} onOpenChange={setSendDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Send New Message</DialogTitle>
            <DialogDescription>Select users and compose your message</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Select Recipients</Label>
              <div className="flex gap-2 mt-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search users by name, email, or role..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <Button size="sm" variant="outline" onClick={handleSelectAll}>
                  Select All
                </Button>
                <Button size="sm" variant="outline" onClick={handleDeselectAll}>
                  Deselect All
                </Button>
              </div>
              <ScrollArea className="h-[200px] border rounded-md mt-2 p-2">
                <div className="space-y-1">
                  {filteredUsers.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">No users found</p>
                  ) : (
                    filteredUsers.map((user) => (
                      <div
                        key={user.id}
                        className={`flex items-center gap-2 p-2 rounded-md cursor-pointer hover:bg-accent ${
                          selectedUsers.includes(user.id) ? "bg-accent" : ""
                        }`}
                        onClick={() => handleToggleUser(user.id)}
                      >
                        <input
                          type="checkbox"
                          checked={selectedUsers.includes(user.id)}
                          onChange={() => {}}
                          className="h-4 w-4"
                        />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{user.full_name}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                        <Badge variant={user.role === "operator" ? "default" : "secondary"}>{user.role}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
              <p className="text-xs text-muted-foreground mt-1">{selectedUsers.length} user(s) selected</p>
            </div>

            <div>
              <Label>Message</Label>
              <Textarea
                placeholder="Enter your message..."
                value={messageContent}
                onChange={(e) => setMessageContent(e.target.value)}
                rows={6}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSendDialog(false)
                setSelectedUsers([])
                setMessageContent("")
                setSearchTerm("")
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleSendMessage} disabled={selectedUsers.length === 0 || !messageContent.trim()}>
              <Send className="h-4 w-4 mr-2" />
              Send to {selectedUsers.length} User{selectedUsers.length !== 1 ? "s" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reply Dialog */}
      <Dialog open={replyDialog} onOpenChange={setReplyDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reply to Message</DialogTitle>
            <DialogDescription>
              Reply to {replyToMessage && (replyToMessage.sender_id === currentUserId ? replyToMessage.receiver?.full_name : replyToMessage.sender?.full_name)}
            </DialogDescription>
          </DialogHeader>
          {replyToMessage && (
            <div className="space-y-4">
              <div className="p-3 bg-muted rounded-md">
                <p className="text-sm font-medium mb-1">Original Message:</p>
                <p className="text-sm text-muted-foreground">{replyToMessage.content}</p>
              </div>
              <div>
                <Label>Your Reply</Label>
                <Textarea
                  placeholder="Enter your reply..."
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  rows={6}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setReplyDialog(false)
              setReplyToMessage(null)
              setReplyContent("")
            }}>
              Cancel
            </Button>
            <Button onClick={handleReply} disabled={!replyContent.trim()}>
              <Send className="h-4 w-4 mr-2" />
              Send Reply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
