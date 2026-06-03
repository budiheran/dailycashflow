import { supabase } from "../supabase";

export const createTransaction = async (transactionData) => {
  try {
    const { data, error } = await supabase
      .from("transactions")
      .insert([transactionData])
      .select()
      .single();

    if (error) {
      throw error;
    }

    return { data, error: null };
  } catch (error) {
    console.error(error);
    return { data: null, error };
  }
};

export const fetchTransactions = async () => {
  try {
    const { data, error } = await supabase
      .from("transactions")
      .select("id,date,type,category,amount,note,created_at")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return { data, error: null };
  } catch (error) {
    console.error(error);
    return { data: [], error };
  }
};

export const updateTransaction = async (transactionId, transactionData) => {
  try {
    const { data, error } = await supabase
      .from("transactions")
      .update(transactionData)
      .eq("id", transactionId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return { data, error: null };
  } catch (error) {
    console.error(error);
    return { data: null, error };
  }
};

export const deleteTransaction = async (transactionId) => {
  try {
    const { error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", transactionId);

    if (error) {
      throw error;
    }

    return { error: null };
  } catch (error) {
    console.error(error);
    return { error };
  }
};
