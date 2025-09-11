import React, { useState, useEffect } from "react";
import { io } from "socket.io-client";
import axios from "axios";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

const socket = io("http://localhost:4000"); // replace with your backend URL if needed

export default function App() {
  const [boards, setBoards] = useState([]);
  const [columns, setColumns] = useState({});
  const [cards, setCards] = useState({});
  const [newBoardTitle, setNewBoardTitle] = useState("");
  const [newColumnTitle, setNewColumnTitle] = useState({});
  const [newCardTitle, setNewCardTitle] = useState({});
  const [newCardDescription, setNewCardDescription] = useState({});

  // Fetch boards and columns/cards
  useEffect(() => {
    fetchBoards();

    // Socket.io listeners
    socket.on("board_created", (board) => {
      setBoards((prev) => [...prev, board]);
    });

    socket.on("column_created", (column) => {
      setColumns((prev) => ({
        ...prev,
        [column.board_id]: prev[column.board_id] ? [...prev[column.board_id], column] : [column],
      }));
    });

    socket.on("card_created", (card) => {
      setCards((prev) => ({
        ...prev,
        [card.column_id]: prev[card.column_id] ? [...prev[card.column_id], card] : [card],
      }));
    });

    socket.on("card_updated", (card) => {
      setCards((prev) => ({
        ...prev,
        [card.column_id]: prev[card.column_id].map((c) => (c.id === card.id ? card : c)),
      }));
    });

    socket.on("card_deleted", ({ id }) => {
      setCards((prev) => {
        const newCards = { ...prev };
        for (const colId in newCards) {
          newCards[colId] = newCards[colId].filter((c) => c.id !== id);
        }
        return newCards;
      });
    });

    return () => {
      socket.off("board_created");
      socket.off("column_created");
      socket.off("card_created");
      socket.off("card_updated");
      socket.off("card_deleted");
    };
  }, []);

  const fetchBoards = async () => {
    try {
      const res = await axios.get("http://localhost:4000/boards");
      setBoards(res.data);

      // Fetch columns for each board
      res.data.forEach(async (board) => {
        const colRes = await axios.get(`http://localhost:4000/boards/${board.id}/columns`);
        setColumns((prev) => ({ ...prev, [board.id]: colRes.data }));

        // Fetch cards for each column
        colRes.data.forEach(async (col) => {
          const cardRes = await axios.get(`http://localhost:4000/columns/${col.id}/cards`);
          setCards((prev) => ({ ...prev, [col.id]: cardRes.data }));
        });
      });
    } catch (err) {
      console.error(err);
    }
  };

  // Create new board
  const handleAddBoard = async () => {
    if (!newBoardTitle) return;
    await axios.post("http://localhost:4000/boards", { title: newBoardTitle });
    setNewBoardTitle("");
  };

  // Create new column
  const handleAddColumn = async (boardId) => {
    if (!newColumnTitle[boardId]) return;
    await axios.post("http://localhost:4000/columns", {
      title: newColumnTitle[boardId],
      board_id: boardId,
    });
    setNewColumnTitle((prev) => ({ ...prev, [boardId]: "" }));
  };

  // Create new card
  const handleAddCard = async (columnId) => {
    if (!newCardTitle[columnId]) return;
    await axios.post("http://localhost:4000/cards", {
      title: newCardTitle[columnId],
      description: newCardDescription[columnId] || "",
      column_id: columnId,
      assignee: "",
    });
    setNewCardTitle((prev) => ({ ...prev, [columnId]: "" }));
    setNewCardDescription((prev) => ({ ...prev, [columnId]: "" }));
  };

  // Drag and drop handling
  const onDragEnd = async (result) => {
    const { source, destination, draggableId } = result;
    if (!destination) return;

    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const cardList = Array.from(cards[source.droppableId]);
    const [movedCard] = cardList.splice(source.index, 1);

    if (source.droppableId === destination.droppableId) {
      // Same column
      cardList.splice(destination.index, 0, movedCard);
      setCards((prev) => ({ ...prev, [source.droppableId]: cardList }));
    } else {
      // Different column
      const destList = cards[destination.droppableId] ? Array.from(cards[destination.droppableId]) : [];
      destList.splice(destination.index, 0, movedCard);

      setCards((prev) => ({
        ...prev,
        [source.droppableId]: cardList,
        [destination.droppableId]: destList,
      }));

      // Update card column on backend
      await axios.put(`http://localhost:4000/cards/${draggableId}`, { column_id: destination.droppableId });
    }
  };

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">Kanban Board</h1>

      {/* Add Board */}
      <div className="mb-6">
        <input
          type="text"
          placeholder="New Board Title"
          value={newBoardTitle}
          onChange={(e) => setNewBoardTitle(e.target.value)}
          className="border p-2 mr-2"
        />
        <button onClick={handleAddBoard} className="bg-blue-500 text-white p-2 rounded">
          Add Board
        </button>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        {boards.map((board) => (
          <div key={board.id} className="mb-8">
            <h2 className="text-xl font-semibold mb-2">{board.title}</h2>

            {/* Add Column */}
            <div className="mb-2">
              <input
                type="text"
                placeholder="New Column Title"
                value={newColumnTitle[board.id] || ""}
                onChange={(e) =>
                  setNewColumnTitle((prev) => ({ ...prev, [board.id]: e.target.value }))
                }
                className="border p-1 mr-2"
              />
              <button
                onClick={() => handleAddColumn(board.id)}
                className="bg-green-500 text-white p-1 rounded"
              >
                Add Column
              </button>
            </div>

            <div className="flex space-x-4">
              {columns[board.id]?.map((column) => (
                <div key={column.id} className="bg-gray-100 p-2 rounded w-64">
                  <h3 className="font-semibold mb-2">{column.title}</h3>

                  {/* Add Card */}
                  <input
                    type="text"
                    placeholder="Card Title"
                    value={newCardTitle[column.id] || ""}
                    onChange={(e) =>
                      setNewCardTitle((prev) => ({ ...prev, [column.id]: e.target.value }))
                    }
                    className="border p-1 mb-1 w-full"
                  />
                  <textarea
                    placeholder="Card Description"
                    value={newCardDescription[column.id] || ""}
                    onChange={(e) =>
                      setNewCardDescription((prev) => ({ ...prev, [column.id]: e.target.value }))
                    }
                    className="border p-1 mb-1 w-full"
                  />
                  <button
                    onClick={() => handleAddCard(column.id)}
                    className="bg-purple-500 text-white p-1 rounded w-full mb-2"
                  >
                    Add Card
                  </button>

                  <Droppable droppableId={column.id}>
                    {(provided) => (
                      <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className="space-y-1 min-h-[50px]"
                      >
                        {cards[column.id]?.map((card, index) => (
                          <Draggable key={card.id} draggableId={card.id} index={index}>
                            {(provided) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className="bg-white p-2 rounded shadow"
                              >
                                <strong>{card.title}</strong>
                                <p>{card.description}</p>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              ))}
            </div>
          </div>
        ))}
      </DragDropContext>
    </div>
  );
}
